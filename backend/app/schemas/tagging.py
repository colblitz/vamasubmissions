"""Schemas for tags, reviews and the review queue."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class FieldChange(BaseModel):
    """Values to add to / remove from one field of a post."""

    add: List[str] = Field(default_factory=list, max_length=300)
    remove: List[str] = Field(default_factory=list, max_length=300)


class PostChange(BaseModel):
    """A person's changes to a post. mark_reviewed: true = I have looked at all three fields,
    false = take the reviewed mark off, null/absent = just these changes."""

    tags: FieldChange = Field(default_factory=FieldChange)
    characters: FieldChange = Field(default_factory=FieldChange)
    series: FieldChange = Field(default_factory=FieldChange)
    mark_reviewed: Optional[bool] = None


class TagItem(BaseModel):
    label: str
    state: str  # confirmed | suggested


class PostTagState(BaseModel):
    """What the post card shows after a change."""

    id: int
    characters: List[str]
    series: List[str]
    tags: List[str]
    tag_items: List[TagItem]
    tag_total: int
    reviewed: bool
    reviewed_at: Optional[datetime] = None
    added: List[str] = Field(default_factory=list)
    removed: List[str] = Field(default_factory=list)
