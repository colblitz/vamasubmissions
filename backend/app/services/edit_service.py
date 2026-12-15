"""Edit history: the audit log of every change to a post, and undo (admin).

Edits apply immediately (there are no suggestions to approve); see tag_service.apply_changes.
"""

from datetime import datetime
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.edit_history import EditHistory
from app.models.post import Post
from app.models.user import User
from app.schemas.post_edit import EditHistoryEntry, EditHistoryList
from app.services import tag_service


def get_edit_history(
    db: Session,
    post_id: Optional[int] = None,
    page: int = 1,
    limit: int = 50,
) -> EditHistoryList:
    """
    Get edit history (audit log).

    Args:
        db: Database session
        post_id: Optional post ID to filter by
        page: Page number (1-indexed)
        limit: Results per page

    Returns:
        List of edit history entries
    """
    # Automatic additions (name loader) have no user; this log is for reviewing human edits
    q = db.query(EditHistory).filter(EditHistory.suggester_id.isnot(None))

    if post_id:
        q = q.filter(EditHistory.post_id == post_id)

    # Get total count
    total = q.count()

    # Apply pagination
    offset = (page - 1) * limit
    history_entries = q.order_by(EditHistory.applied_at.desc()).offset(offset).limit(limit).all()

    # Build detailed response
    history_with_details = []
    for entry in history_entries:
        post = db.query(Post).filter(Post.id == entry.post_id).first()
        suggester = (
            db.query(User).filter(User.id == entry.suggester_id).first()
            if entry.suggester_id
            else None
        )
        approver = (
            db.query(User).filter(User.id == entry.approver_id).first()
            if entry.approver_id
            else None
        )

        # Get thumbnail URL if available
        post_thumbnail = None
        if post and post.thumbnail_urls:
            post_thumbnail = post.thumbnail_urls[0] if post.thumbnail_urls else None

        history_detail = EditHistoryEntry(
            id=entry.id,
            post_id=entry.post_id,
            suggester_id=entry.suggester_id,
            approver_id=entry.approver_id,
            field_name=entry.field_name,
            action=entry.action,
            value=entry.value,
            reason=entry.reason,
            applied_at=entry.applied_at,
            post_title=post.title if post else "Unknown",
            post_thumbnail=post_thumbnail,
            suggester_username=suggester.patreon_username if suggester else "Unknown",
            approver_username=approver.patreon_username if approver else "Unknown",
        )
        history_with_details.append(history_detail)

    return EditHistoryList(
        history=history_with_details,
        total=total,
        page=page,
        limit=limit,
    )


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
