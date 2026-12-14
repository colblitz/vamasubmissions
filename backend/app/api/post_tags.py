"""Post tags, reviews and the review queue.

Any active patron can change a post and mark it reviewed; changes apply immediately and are logged
(edit_history for each value, post_reviews for review marks). Admins can undo from the history.

Routes:
  GET  /api/posts/{post_id}/tags          all tags of a post in tiers (confirmed / likely / possible / rejected)
  POST /api/posts/{post_id}/edit          change tags / characters / series and optionally (un)mark reviewed
  GET  /api/review/next                   next post nobody has reviewed, with its tags
  GET  /api/review/progress               {reviewed, total}
  GET  /api/review/stats                  owner: per-user review and edit counts
"""

import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.tagging import PostChange, PostTagState
from app.services import post_service, tag_service
from app.services.user_service import get_current_owner_user, get_current_user, get_viewer
from app.utils.thumbnail_sort import sort_thumbnails

logger = logging.getLogger(__name__)

router = APIRouter()  # mounted under /api/posts
review_router = APIRouter()  # mounted under /api/review
limiter = Limiter(key_func=get_remote_address)


def _get_post(db: Session, post_id: int):
    post = post_service.get_post_by_id(db, post_id)
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


def _state(db: Session, post, added=None, removed=None) -> dict:
    tag_service.attach_tag_items(db, [post])
    return {
        "id": post.id,
        "characters": list(post.characters or []),
        "series": list(post.series or []),
        "tags": list(post.tags or []),
        "tag_items": post.tag_items,
        "tag_total": post.tag_total,
        "reviewed": post.reviewed_at is not None,
        "reviewed_at": post.reviewed_at,
        "added": added or [],
        "removed": removed or [],
    }


@router.get("/{post_id}/tags")
async def get_post_tags(
    post_id: int,
    current_user: User = Depends(get_viewer),
    db: Session = Depends(get_db),
):
    """All tags of a post: confirmed, likely, possible (low confidence) and rejected."""
    post = _get_post(db, post_id)
    return {
        "post_id": post.id,
        "reviewed": post.reviewed_at is not None,
        "reviewed_at": post.reviewed_at,
        **tag_service.tiers(db, post),
    }


@router.post("/{post_id}/edit", response_model=PostTagState)
@limiter.limit("120/minute")
async def edit_post(
    request: Request,
    post_id: int,
    change: PostChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Apply changes to a post right away. mark_reviewed=true says "I looked at tags, characters
    and series"; leave it out to change just one field without claiming the whole post."""
    post = _get_post(db, post_id)
    result = tag_service.apply_changes(
        db,
        post,
        current_user,
        tags_add=change.tags.add,
        tags_remove=change.tags.remove,
        characters_add=change.characters.add,
        characters_remove=change.characters.remove,
        series_add=change.series.add,
        series_remove=change.series.remove,
        mark_reviewed=change.mark_reviewed,
    )
    return _state(db, post, result["added"], result["removed"])


@review_router.get("/next")
async def next_to_review(
    skip: Optional[str] = Query(None, description="Comma-separated post ids to leave out"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """The next published post nobody has reviewed, with everything the review screen shows."""
    try:
        skipped: List[int] = [int(x) for x in (skip or "").split(",") if x.strip()]
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid skip list")
    post = tag_service.next_unreviewed(db, skipped)
    progress = tag_service.progress(db)
    if post is None:
        return {"post": None, "progress": progress}
    return {
        "post": {
            "id": post.id,
            "post_id": post.post_id,
            "title": post.title,
            "timestamp": post.timestamp,
            "patreon_url": post.patreon_url,
            "characters": list(post.characters or []),
            "series": list(post.series or []),
            "thumbnail_urls": sort_thumbnails(post.thumbnail_urls or []),
        },
        "tags": tag_service.tiers(db, post),
        "progress": progress,
    }


@review_router.get("/progress")
async def review_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """How many published posts have been reviewed."""
    return tag_service.progress(db)


@review_router.get("/stats")
async def review_stats(
    days: int = Query(30, ge=1, le=365),
    current_user: User = Depends(get_current_owner_user),
    db: Session = Depends(get_db),
):
    """Owner only: per-user reviews and edits."""
    return {"progress": tag_service.progress(db), "users": tag_service.reviewer_stats(db, days)}
