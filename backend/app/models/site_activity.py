"""Site usage stats: one row per day, kind and key, written as events happen."""

from sqlalchemy import Column, Date, Index, Integer, String, Text

from app.core.database import Base


class SiteActivityDaily(Base):
    """kind: login, searcher, guest_ip, char, series or tag. count: searches that day (page 1 only)."""

    __tablename__ = "site_activity_daily"

    day = Column(Date, primary_key=True)
    kind = Column(String(20), primary_key=True)
    key = Column(Text, primary_key=True)
    label = Column(Text)
    count = Column(Integer, nullable=False, default=0)

    __table_args__ = (Index("ix_site_activity_daily_kind_day", "kind", "day"),)
