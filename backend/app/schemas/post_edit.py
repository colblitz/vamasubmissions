"""Post Edit schemas."""

from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.utils.validation import normalize_text


class PostEditBase(BaseModel):
    """Base post edit schema."""

    field_name: Literal["characters", "series", "tags"]
    action: Literal["ADD", "DELETE"]
    value: str = Field(..., min_length=1)


class PostEditCreate(PostEditBase):
    """Schema for creating a post edit suggestion."""

    post_id: int

    @field_validator("value")
    @classmethod
    def validate_value(cls, v: str) -> str:
        """Validate and normalize value."""
        normalized = normalize_text(v)
        if not normalized:
            raise ValueError("Value cannot be empty")
        return normalized


class PostEditUpdate(BaseModel):
    """Schema for updating a post edit (admin only)."""

    status: Optional[Literal["pending", "approved", "rejected"]] = None


class EditRejectRequest(BaseModel):
    """Schema for rejecting an edit."""

    reason: Optional[str] = None


class PostEdit(PostEditBase):
    """Schema for post edit responses."""

    id: int
    post_id: int
    suggester_id: Optional[int]
    status: str
    approver_id: Optional[int] = None
    created_at: datetime
    approved_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PostEditWithDetails(PostEdit):
    """Schema for post edit with additional details."""

    post_title: str
    post_thumbnail: Optional[str] = None
    suggester_username: Optional[str] = None
    approver_username: Optional[str] = None

    class Config:
        from_attributes = True


class PostEditApprove(BaseModel):
    """Schema for approving a post edit."""

    pass  # No additional fields needed, approval is implicit


class PostEditList(BaseModel):
    """Schema for list of post edits."""

    edits: List[PostEditWithDetails]
    total: int
    page: int = 1
    limit: int = 50


class EditHistoryChange(BaseModel):
    """One value added to or removed from a post."""

    id: int
    field_name: str
    action: str
    value: str


class EditHistoryEntry(BaseModel):
    """One save by a person: kind is "edit", "review" (marked reviewed) or "unreview"."""

    kind: str
    post_id: int
    post_title: Optional[str] = None
    post_thumbnail: Optional[str] = None
    user_id: Optional[int] = None
    username: Optional[str] = None
    applied_at: datetime
    changes: List[EditHistoryChange] = []


class EditHistoryList(BaseModel):
    """Schema for edit history list."""

    history: List[EditHistoryEntry]
    total: int
    page: int = 1
    limit: int = 50
