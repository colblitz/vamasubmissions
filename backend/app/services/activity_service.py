"""Site usage stats, written as events happen and read back by the owner's Activity page.

The record_* functions are meant to run as FastAPI background tasks: they open their own session, and a failure is
logged, never raised, so counting a visit can never break a request.
"""

import logging
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Iterable, Optional

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.site_activity import SiteActivityDaily as T

logger = logging.getLogger(__name__)

PERIOD_DAYS = {"day": 1, "week": 7, "month": 30}
TOP_TERMS = 50


def upsert(db: Session, rows: Iterable[tuple], replace: bool = False) -> None:
    """rows: (day, kind, key, label, count). Counts add up; with replace the larger count wins (for backfills)."""
    merged = {}
    for day, kind, key, label, count in rows:
        prev = merged.get((day, kind, key))
        merged[(day, kind, key)] = (label or (prev and prev[0]), count + (prev[1] if prev else 0))
    if not merged:
        return
    stmt = insert(T).values(
        [
            {"day": d, "kind": k, "key": key, "label": label, "count": count}
            for (d, k, key), (label, count) in merged.items()
        ]
    )
    new_count = (
        func.greatest(T.count, stmt.excluded.count) if replace else T.count + stmt.excluded.count
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=[T.day, T.kind, T.key],
        set_={"count": new_count, "label": func.coalesce(stmt.excluded.label, T.label)},
    )
    db.execute(stmt)
    db.commit()


def _record(rows: list[tuple]) -> None:
    db = SessionLocal()
    try:
        upsert(db, rows)
    except Exception:
        db.rollback()
        logger.warning("Could not record site activity", exc_info=True)
    finally:
        db.close()


def _today() -> date:
    return datetime.utcnow().date()


def record_login(patreon_id: str, username: str) -> None:
    _record([(_today(), "login", str(patreon_id), username, 0)])


def record_guest_login(ip: str) -> None:
    _record([(_today(), "guest_ip", ip, None, 0)])


def record_search(
    username: str,
    ip: str,
    is_guest: bool,
    page: int,
    characters: Optional[list] = None,
    series: Optional[list] = None,
    tags: Optional[list] = None,
) -> None:
    """Any page marks the visitor as having searched; only page 1 counts as a search (and its terms), so paging
    through results doesn't inflate anything."""
    day, first = _today(), 1 if page == 1 else 0
    rows = (
        [(day, "guest_ip", ip, None, first)]
        if is_guest
        else [(day, "searcher", username, None, first)]
    )
    if first:
        for kind, terms in (("char", characters), ("series", series), ("tag", tags)):
            rows += [(day, kind, t.strip().lower(), None, 1) for t in terms or [] if t.strip()]
    _record(rows)


def get_stats(db: Session, period: str) -> dict:
    q = db.query(T)
    if period in PERIOD_DAYS:
        q = q.filter(T.day > _today() - timedelta(days=PERIOD_DAYS[period]))

    def sums(kind: str, label: bool = False):
        cols = [T.key, func.sum(T.count)] + ([func.max(T.label)] if label else [])
        return q.filter(T.kind == kind).with_entities(*cols).group_by(T.key).all()

    def top(kind: str) -> list[dict]:
        rows = sorted(sums(kind), key=lambda r: (-r[1], r[0]))[:TOP_TERMS]
        return [{"term": k, "count": int(c)} for k, c in rows]

    logins = sums("login", label=True)
    searchers = sums("searcher")
    guests = sorted(sums("guest_ip"), key=lambda r: (-r[1], r[0]))
    by_count = defaultdict(int)
    for name, c in searchers:
        if c:
            by_count[name] = int(c)
    return {
        "period": period,
        "unique_visitors_by_login": len(logins),
        "unique_visitors_by_search": len(searchers),
        "unique_visitors_by_guest_ip": len(guests),
        "visitor_names_by_login": sorted(label or key for key, _, label in logins),
        "visitor_names_by_search": sorted(k for k, _ in searchers),
        "guest_ips": [{"ip": ip, "searches": int(c)} for ip, c in guests],
        "searches_per_user": sorted(
            ({"username": u, "count": c} for u, c in by_count.items()), key=lambda r: -r["count"]
        ),
        "most_popular_chars": top("char"),
        "most_popular_series": top("series"),
        "most_popular_tags": top("tag"),
    }
