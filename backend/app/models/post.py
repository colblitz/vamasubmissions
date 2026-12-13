"""Post model for VAMA's existing Patreon posts."""

from sqlalchemy import ARRAY, Column, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.utils.thumb_sizes import sizes_for


class Post(Base):
    """Post model representing VAMA's Patreon posts."""

    __tablename__ = "posts"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(String(255), unique=True, nullable=False, index=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    patreon_url = Column(Text, nullable=False)
    title = Column(Text, nullable=False)
    characters = Column(ARRAY(Text), nullable=False, default=[])
    series = Column(ARRAY(Text), nullable=False, default=[])
    tags = Column(ARRAY(Text), nullable=False, default=[])
    thumbnail_url = Column(Text, nullable=True)
    thumbnail_urls = Column(ARRAY(Text), nullable=False, default=[])
    # {file name: [width, height]}, see app/utils/thumb_sizes.py
    thumbnail_dims = Column(JSONB, nullable=False, default=dict, server_default="{}")

    # Post import status
    status = Column(String(20), nullable=False, default="published", index=True)

    # A person has looked at the post's tags, characters and series
    reviewed_at = Column(DateTime, nullable=True, index=True)
    reviewed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    # Relationships
    edits = relationship("PostEdit", back_populates="post", cascade="all, delete-orphan")
    edit_history = relationship("EditHistory", back_populates="post", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Post(id={self.id}, post_id={self.post_id}, title={self.title})>"

    @property
    def thumbnail_sizes(self):
        """[width, height] (or None) for each of thumbnail_urls."""
        return sizes_for(self.thumbnail_urls, self.thumbnail_dims)

    @property
    def character_count(self) -> int:
        """Get number of characters in this post."""
        return len(self.characters) if self.characters else 0

    @property
    def has_multiple_characters(self) -> bool:
        """Check if post has multiple characters (for yuri/lesbian tagging)."""
        return self.character_count >= 2

    @property
    def reviewed(self) -> bool:
        """Check if a person has reviewed this post."""
        return self.reviewed_at is not None

    @property
    def is_pending(self) -> bool:
        """Check if post is pending review."""
        return self.status == "pending"

    @property
    def is_published(self) -> bool:
        """Check if post is published and visible in search."""
        return self.status == "published"

    @property
    def is_ready_to_publish(self) -> bool:
        """Check if post has required metadata to be published."""
        return bool(self.characters and self.series)
