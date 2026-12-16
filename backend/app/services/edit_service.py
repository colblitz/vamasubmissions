"""Edit history: the audit log of every change to a post, and undo (admin).

Edits apply immediately (there are no suggestions to approve); see tag_service.apply_changes.
"""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booru_tag import PostReview
from app.models.edit_history import EditHistory
from app.models.post import Post
from app.models.user import User
from app.schemas.post_edit import EditHistoryChange, EditHistoryEntry, EditHistoryList
from app.services import tag_service

SAVE_GAP = timedelta(seconds=2)  # rows written this close together belong to one save
SAVE_LAG = timedelta(seconds=5)  # a review mark is stamped when its save starts, the rows a bit later


def get_edit_history(
    db: Session,
    post_id: Optional[int] = None,
    page: int = 1,
    limit: int = 50,
) -> EditHistoryList:
    """Edit history (audit log) of what people did, one entry per save rather than per value.

    The rows one save writes are grouped (same post and person, written within a moment of each other); a save
    that also marked the post reviewed (or not) becomes a "review" (or "unreview") entry, a review with no
    changes is an entry of its own, and the rest are plain "edit" entries. Automatic additions have no person
    and are left out.
    """
    q = db.query(EditHistory).filter(
        EditHistory.suggester_id.isnot(None), EditHistory.action.in_(("ADD", "DELETE"))
    )
    rq = db.query(PostReview).filter(
        PostReview.user_id.isnot(None), PostReview.action.in_(("review", "unreview"))
    )
    if post_id:
        q = q.filter(EditHistory.post_id == post_id)
        rq = rq.filter(PostReview.post_id == post_id)

    events: list = []
    for r in q.order_by(
        EditHistory.post_id, EditHistory.suggester_id, EditHistory.applied_at, EditHistory.id
    ):
        last = events[-1] if events else None
        if (
            last
            and last["post_id"] == r.post_id
            and last["user_id"] == r.suggester_id
            and r.applied_at - last["end"] <= SAVE_GAP
        ):
            last["end"] = r.applied_at
        else:
            last = {
                "kind": "edit",
                "post_id": r.post_id,
                "user_id": r.suggester_id,
                "at": r.applied_at,
                "end": r.applied_at,
                "changes": [],
            }
            events.append(last)
        last["changes"].append(
            EditHistoryChange(id=r.id, field_name=r.field_name, action=r.action, value=r.value)
        )

    for rv in rq.order_by(PostReview.id):
        mine = next(
            (
                e
                for e in events
                if e["kind"] == "edit"
                and e["post_id"] == rv.post_id
                and e["user_id"] == rv.user_id
                and rv.created_at - SAVE_GAP <= e["at"] <= rv.created_at + SAVE_LAG
            ),
            None,
        )
        if mine:
            mine["kind"] = rv.action
        else:
            events.append(
                {
                    "kind": rv.action,
                    "post_id": rv.post_id,
                    "user_id": rv.user_id,
                    "at": rv.created_at,
                    "changes": [],
                }
            )

    events.sort(key=lambda e: e["at"], reverse=True)
    total = len(events)
    shown = events[(page - 1) * limit : page * limit]

    posts = {
        p.id: p
        for p in db.query(Post).filter(Post.id.in_({e["post_id"] for e in shown})).all()
    }
    users = {
        u.id: u.patreon_username
        for u in db.query(User).filter(User.id.in_({e["user_id"] for e in shown})).all()
    }
    history = []
    for e in shown:
        post = posts.get(e["post_id"])
        history.append(
            EditHistoryEntry(
                kind=e["kind"],
                post_id=e["post_id"],
                post_title=post.title if post else "Unknown",
                post_thumbnail=post.thumbnail_urls[0] if post and post.thumbnail_urls else None,
                user_id=e["user_id"],
                username=users.get(e["user_id"]) or "Unknown",
                applied_at=e["at"],
                changes=e["changes"],
            )
        )
    return EditHistoryList(history=history, total=total, page=page, limit=limit)


def undo_edit(
    db: Session,
    history_id: int,
    user_id: int,
    is_admin: bool = False,
) -> EditHistory:
    """
    Undo an edit from history (admin only).

    Args:
        db: Database session
        history_id: History entry ID
        user_id: User ID performing the undo
        is_admin: Whether user is admin

    Returns:
        History entry
    """
    if not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can undo edits",
        )

    history = db.query(EditHistory).filter(EditHistory.id == history_id).first()
    if not history:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History entry not found",
        )

    # Get the post
    post = db.query(Post).filter(Post.id == history.post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )

    # Reverse the edit
    field_name = history.field_name
    action = history.action
    value = history.value

    if field_name == "tags":
        tag_service.undo_tag_history(db, post, action, value)
        post.updated_at = datetime.utcnow()
        db.commit()
        return history

    current_values = list(getattr(post, field_name, []))

    # Reverse the action
    if action == "ADD":
        # Remove the value that was added
        current_values = [v for v in current_values if v.lower() != value.lower()]
    elif action == "DELETE":
        # Add back the value that was deleted
        if not any(v.lower() == value.lower() for v in current_values):
            current_values.append(value)

    # Update post
    setattr(post, field_name, current_values)
    post.updated_at = datetime.utcnow()

    db.commit()

    return history
