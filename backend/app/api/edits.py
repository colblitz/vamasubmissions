"""Edit history API endpoints (the audit log of changes, and admin undo)."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.post_edit import EditHistoryList
from app.services import edit_service
from app.services.user_service import get_current_owner_user, get_current_user

router = APIRouter()


@router.get("/history", response_model=EditHistoryList)
async def get_edit_history(
    post_id: int = Query(None, description="Filter by post ID"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Results per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get edit history (audit log): who changed what on which post."""
    return edit_service.get_edit_history(db, post_id=post_id, page=page, limit=limit)


@router.post("/history/{history_id}/undo", status_code=status.HTTP_200_OK)
async def undo_edit(
    history_id: int,
    current_user: User = Depends(get_current_owner_user),
    db: Session = Depends(get_db),
):
    """Undo an edit from history (admin only)."""
    edit_service.undo_edit(db, history_id, current_user.id, is_admin=True)
    return {"message": "Edit undone successfully"}
