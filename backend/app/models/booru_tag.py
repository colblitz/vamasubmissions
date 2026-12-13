"""Tag dictionary, per-post tags and the review log (see migration 024)."""

from sqlalchemy import (
    ARRAY,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    func,
)

from app.core.database import Base

CUSTOM_TAG_BASE = 2_000_000_000  # ids at or above this are custom (not booru) tags


class BooruTag(Base):
    """A tag: the WD tagger vocabulary (id = Danbooru tag id) or a custom tag."""

    __tablename__ = "booru_tags"

    id = Column(Integer, primary_key=True)
    name = Column(Text, nullable=False, unique=True)
    category = Column(SmallInteger, nullable=False, default=0)  # 0 general, 4 character, 100 custom
    n_posts = Column(Integer, nullable=False, default=0)
    hidden = Column(Boolean, nullable=False, default=False)
    group_slug = Column(Text)  # semantic group (app/services/tag_groups.py); NULL = other

    @property
    def label(self) -> str:
        return self.name.replace("_", " ")


class PostTag(Base):
    """One tag on one post: 's' suggested by the model, 'c' confirmed, 'r' rejected by a person."""

    __tablename__ = "post_tags"

    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), primary_key=True)
    tag_id = Column(Integer, ForeignKey("booru_tags.id"), primary_key=True)
    state = Column(String(1), nullable=False, default="s")
    score = Column(SmallInteger)
    n5 = Column(SmallInteger)
    n7 = Column(SmallInteger)
    n9 = Column(SmallInteger)
    active = Column(Boolean, nullable=False, default=False)

    __table_args__ = (CheckConstraint("state IN ('s', 'c', 'r')", name="post_tags_state_check"),)


class PostReview(Base):
    """Log of review actions on a post (who marked it reviewed, with what changes)."""

    __tablename__ = "post_reviews"

    id = Column(Integer, primary_key=True)
    post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    action = Column(String(20), nullable=False)  # review, unreview, edit, legacy
    added = Column(ARRAY(Text), nullable=False, default=[])
    removed = Column(ARRAY(Text), nullable=False, default=[])
    created_at = Column(DateTime, server_default=func.now())
