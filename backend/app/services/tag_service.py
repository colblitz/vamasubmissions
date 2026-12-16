"""Tags per post: booru tags from the tagger, confirmed/rejected by people, and the "reviewed" flag.

State of a (post, tag) row: 's' suggested by the model, 'c' confirmed by a person, 'r' rejected by a person.
`active` is what search and the post card use: confirmed, or a likely model tag (reviewed post or not).
A tag is "likely" when it scores >= 0.7 on at least 2 images or >= 0.95 on one (n7 >= 2 or score >= 950).
Edits apply immediately (no approval step); every change is written to edit_history.
"""

import logging
import math
import time
from datetime import datetime
from typing import Dict, Iterable, List, Optional

from fastapi import HTTPException
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.models.booru_tag import CUSTOM_TAG_BASE, BooruTag, PostReview, PostTag
from app.models.edit_history import EditHistory
from app.models.post import Post
from app.models.user import User
from app.services import alias_service, tag_groups
from app.utils.validation import normalize_text

logger = logging.getLogger(__name__)

DEFAULT_SHOWN = 10  # tags shown on a card before "show all"
DF_FLOOR = 20  # a tag on fewer posts than this counts as if it were on this many
SUPPORT_CAP = 8  # images beyond this add no weight
POSSIBLE_MIN_SCORE = 500  # model rows are stored from 0.5
MAX_POSSIBLE = 60
LIKELY_SQL = "(pt.n7 >= 2 OR pt.score >= 950)"

_total_cache = {"t": 0.0, "n": 1}


def tag_key(value: str) -> str:
    """Matching key of a tag: lower case, underscores as spaces, one space between words."""
    return " ".join((value or "").replace("_", " ").lower().split())


def is_likely(n7: Optional[int], score: Optional[int]) -> bool:
    return (n7 or 0) >= 2 or (score or 0) >= 950


def total_posts(db: Session) -> int:
    """Published posts (cached a few minutes); the 'rarity' of a tag is relative to it."""
    if time.time() - _total_cache["t"] > 300:
        n = db.execute(text("SELECT COUNT(*) FROM posts WHERE status = 'published'")).scalar()
        _total_cache.update(t=time.time(), n=max(int(n or 1), 1))
    return _total_cache["n"]


def weight(n_posts: int, n7: Optional[int], total: int) -> float:
    """Most distinctive first: rare across posts x supported by several images."""
    support = min(SUPPORT_CAP if n7 is None else n7, SUPPORT_CAP) / float(SUPPORT_CAP)
    return math.log(max(total, 1) / float(max(n_posts or 0, DF_FLOOR))) * support


# ---------------------------------------------------------------------------
# Dictionary
# ---------------------------------------------------------------------------


def find_tag(db: Session, value: str) -> Optional[BooruTag]:
    """Tag whose name matches the text (case, underscores and spaces ignored)."""
    key = tag_key(value)
    if not key:
        return None
    expr = func.lower(func.replace(BooruTag.name, "_", " "))
    order = (BooruTag.category.asc(), BooruTag.n_posts.desc())
    tag = db.query(BooruTag).filter(expr == key).order_by(*order).first()
    if tag is None:  # an old name that has an alias (stockings -> thighhighs)
        resolved = alias_service.AliasCache.resolve_alias(db, "tags", value)
        if tag_key(resolved) != key:
            tag = db.query(BooruTag).filter(expr == tag_key(resolved)).order_by(*order).first()
    return tag


def find_tag_ids(db: Session, value: str) -> List[int]:
    """Tag ids for a search term: the exact tag if there is one, else every tag containing the text."""
    key = tag_key(value)
    if not key:
        return []
    expr = func.lower(func.replace(BooruTag.name, "_", " "))
    exact = [r[0] for r in db.query(BooruTag.id).filter(expr == key).all()]
    if exact:
        return exact
    like = "%" + key.replace("%", r"\%").replace("_", r"\_") + "%"
    return [r[0] for r in db.query(BooruTag.id).filter(expr.like(like)).limit(500).all()]


def create_custom_tag(db: Session, label: str) -> BooruTag:
    """A tag that is not in the booru vocabulary (admin only: hilichurl, voting winner, ...)."""
    label = normalize_text(label)
    if not label or len(label) > 80:
        raise HTTPException(status_code=400, detail="Invalid tag name")
    top = db.query(func.max(BooruTag.id)).scalar() or 0
    tag = BooruTag(
        id=max(top, CUSTOM_TAG_BASE - 1) + 1, name=label, category=100, group_slug=tag_groups.group_of(label)
    )
    db.add(tag)
    db.flush()
    return tag


def autocomplete(db: Session, query: str, limit: int = 10, include_unused: bool = False) -> List[str]:
    """Tag labels containing the text, prefix matches and common tags first.
    include_unused: also tags no post has yet (for adding a tag to a post)."""
    key = tag_key(query)
    if not key:
        return []
    like = "%" + key.replace("%", r"\%").replace("_", r"\_") + "%"
    rows = db.execute(
        text(
            """
            SELECT REPLACE(name, '_', ' ') AS label
            FROM booru_tags
            WHERE NOT hidden AND (n_posts > 0 OR :unused) AND category IN (0, 100)
              AND LOWER(REPLACE(name, '_', ' ')) LIKE :like
            ORDER BY (LOWER(REPLACE(name, '_', ' ')) LIKE :prefix) DESC, n_posts DESC, name
            LIMIT :limit
            """
        ),
        {
            "like": like,
            "prefix": key.replace("%", r"\%").replace("_", r"\_") + "%",
            "limit": limit,
            "unused": include_unused,
        },
    ).fetchall()
    return [r[0] for r in rows]


# ---------------------------------------------------------------------------
# Derived state
# ---------------------------------------------------------------------------


def recompute_active(db: Session, post_ids: Iterable[int]) -> None:
    """active = confirmed, or a likely model tag that nobody rejected."""
    ids = list(post_ids)
    if not ids:
        return
    db.execute(
        text(
            """
            UPDATE post_tags pt SET active = (
                pt.state = 'c' OR (pt.state = 's' AND (pt.n7 >= 2 OR pt.score >= 950))
            )
            WHERE pt.post_id = ANY(:ids)
            """
        ),
        {"ids": ids},
    )


def refresh_counts(db: Session, tag_ids: Optional[Iterable[int]] = None) -> None:
    """booru_tags.n_posts = posts where the tag is active."""
    if tag_ids is None:
        db.execute(
            text(
                """
                UPDATE booru_tags t SET n_posts = c.n
                FROM (
                    SELECT t2.id, COALESCE(x.n, 0) AS n
                    FROM booru_tags t2
                    LEFT JOIN (SELECT tag_id, COUNT(*) AS n FROM post_tags WHERE active GROUP BY tag_id) x
                      ON x.tag_id = t2.id
                ) c
                WHERE c.id = t.id AND t.n_posts IS DISTINCT FROM c.n
                """
            )
        )
    else:
        ids = list(tag_ids)
        if ids:
            db.execute(
                text(
                    "UPDATE booru_tags t SET n_posts = (SELECT COUNT(*) FROM post_tags pt "
                    "WHERE pt.tag_id = t.id AND pt.active) WHERE t.id = ANY(:ids)"
                ),
                {"ids": ids},
            )


# ---------------------------------------------------------------------------
# Reading
# ---------------------------------------------------------------------------


def tag_items_for_posts(
    db: Session, post_ids: List[int], limit: int = DEFAULT_SHOWN
) -> Dict[int, dict]:
    """For a page of posts: the tags to show on the card (confirmed first, then the most
    distinctive likely tags) and how many there are. {post_id: {"items": [...], "total": n}}"""
    out = {pid: {"items": [], "total": 0} for pid in post_ids}
    if not post_ids:
        return out
    total = total_posts(db)
    rows = db.execute(
        text(
            """
            SELECT pt.post_id, t.name, pt.state, pt.n7, t.n_posts
            FROM post_tags pt JOIN booru_tags t ON t.id = pt.tag_id
            WHERE pt.post_id = ANY(:ids) AND pt.active AND NOT t.hidden AND t.category IN (0, 100)
            """
        ),
        {"ids": post_ids},
    ).fetchall()
    grouped: Dict[int, list] = {}
    for post_id, name, state, n7, n_posts in rows:
        grouped.setdefault(post_id, []).append(
            (
                state != "c",  # confirmed first
                -weight(n_posts, n7 if state == "s" else None, total),
                name,
                state,
            )
        )
    for post_id, items in grouped.items():
        items.sort()
        out[post_id] = {
            "total": len(items),
            "items": [
                {
                    "label": name.replace("_", " "),
                    "state": "confirmed" if state == "c" else "suggested",
                }
                for _, _, name, state in items[: max(limit, 0)]
            ],
        }
    return out


def attach_tag_items(db: Session, posts: List[Post], limit: int = DEFAULT_SHOWN) -> None:
    """Set tag_items / tag_total on post objects (read by the response schemas)."""
    items = tag_items_for_posts(db, [p.id for p in posts], limit)
    for post in posts:
        info = items.get(post.id, {"items": [], "total": 0})
        post.tag_items = info["items"]
        post.tag_total = info["total"]


def tiers(db: Session, post: Post) -> dict:
    """Everything the review screen needs: confirmed, likely, possible and rejected tags,
    each ordered most distinctive first, plus the model's character guesses."""
    total = total_posts(db)
    rows = db.execute(
        text(
            """
            SELECT t.id, t.name, t.category, t.n_posts, pt.state, pt.score, pt.n7, t.group_slug
            FROM post_tags pt JOIN booru_tags t ON t.id = pt.tag_id
            WHERE pt.post_id = :pid AND NOT t.hidden
            """
        ),
        {"pid": post.id},
    ).fetchall()
    confirmed, likely, possible, rejected, characters = [], [], [], [], []
    for tag_id, name, category, n_posts, state, score, n7, group in rows:
        item = {
            "id": tag_id,
            "label": name.replace("_", " "),
            "group": group or "other",
            "score": None if score is None else score / 1000.0,
            "n7": n7,
            "n_posts": n_posts,
            "w": weight(n_posts, n7 if state == "s" else None, total),
        }
        if category == 4:
            if state == "s" and (score or 0) >= 700:
                characters.append(item)
            continue
        if state == "c":
            confirmed.append(item)
        elif state == "r":
            rejected.append(item)
        elif is_likely(n7, score):
            likely.append(item)
        elif (score or 0) >= POSSIBLE_MIN_SCORE:
            possible.append(item)
    names = {"characters": [], "series": []}
    have = {
        "character": {v.lower() for v in (post.characters or [])},
        "series": {v.lower() for v in (post.series or [])},
    }
    for kind, value, score in db.execute(
        text(
            "SELECT kind, value, score FROM post_name_suggestions WHERE post_id = :pid "
            "ORDER BY score DESC NULLS LAST, value"
        ),
        {"pid": post.id},
    ):
        if value.lower() not in have[kind]:
            names["characters" if kind == "character" else "series"].append(value)
    by_w = lambda i: (-i["w"], i["label"])  # noqa: E731
    possible.sort(key=lambda i: (-(i["score"] or 0), i["label"]))
    characters.sort(key=lambda i: -(i["score"] or 0))
    return {
        "confirmed": sorted(confirmed, key=by_w),
        "likely": sorted(likely, key=by_w),
        "possible": possible[:MAX_POSSIBLE],
        "rejected": sorted(rejected, key=by_w),
        "groups": tag_groups.group_list(),
        "character_hints": [c["label"] for c in characters[:5]],
        "name_suggestions": names,
    }


# ---------------------------------------------------------------------------
# Editing
# ---------------------------------------------------------------------------


def _clean(values: Optional[List[str]]) -> List[str]:
    out, seen = [], set()
    for v in values or []:
        v = normalize_text(v)
        if v and v.lower() not in seen:
            out.append(v)
            seen.add(v.lower())
    return out


def _log(db: Session, post: Post, user: User, field: str, action: str, value: str) -> None:
    db.add(
        EditHistory(
            post_id=post.id,
            suggester_id=user.id,
            approver_id=user.id,
            field_name=field,
            action=action,
            value=value,
            applied_at=datetime.utcnow(),
        )
    )


def _edit_names(db: Session, post: Post, user: User, field: str, add: List[str], remove: List[str]):
    """characters / series: plain text arrays on the post."""
    current = list(getattr(post, field) or [])
    added, removed = [], []
    for value in remove:
        keep = [v for v in current if v.lower() != value.lower()]
        if len(keep) != len(current):
            current = keep
            removed.append(value)
            _log(db, post, user, field, "DELETE", value)
    for value in add:
        if not any(v.lower() == value.lower() for v in current):
            current.append(value)
            added.append(value)
            _log(db, post, user, field, "ADD", value)
    if added or removed:
        setattr(post, field, current)
    return added, removed


def _edit_tags(
    db: Session,
    post: Post,
    user: User,
    add: List[str],
    remove: List[str],
    touched: set,
):
    """Tags: confirm (or add) and reject (or remove) rows of post_tags."""
    added, removed = [], []
    for value in remove:
        tag = find_tag(db, value)
        if not tag:
            continue
        row = db.get(PostTag, (post.id, tag.id))
        if row is not None and row.state != "r":
            row.state = "r"
            removed.append(tag.name.replace("_", " "))
            touched.add(tag.id)
            _log(db, post, user, "tags", "DELETE", tag.name.replace("_", " "))
    for value in add:
        tag = find_tag(db, value)
        if tag is None:
            if not user.is_admin:
                raise HTTPException(status_code=400, detail="Unknown tag: %s" % value)
            tag = create_custom_tag(db, value)
        row = db.get(PostTag, (post.id, tag.id))
        if row is None:
            db.add(PostTag(post_id=post.id, tag_id=tag.id, state="c", active=True))
        elif row.state != "c":
            row.state = "c"
        else:
            continue
        added.append(tag.name.replace("_", " "))
        touched.add(tag.id)
        _log(db, post, user, "tags", "ADD", tag.name.replace("_", " "))
    return added, removed


def apply_changes(
    db: Session,
    post: Post,
    user: User,
    tags_add: Optional[List[str]] = None,
    tags_remove: Optional[List[str]] = None,
    characters_add: Optional[List[str]] = None,
    characters_remove: Optional[List[str]] = None,
    series_add: Optional[List[str]] = None,
    series_remove: Optional[List[str]] = None,
    mark_reviewed: Optional[bool] = None,
) -> dict:
    """Apply a person's changes to a post at once, then (optionally) mark it reviewed / not reviewed.
    Returns what changed: {"added": [...], "removed": [...]} over all three fields."""
    touched: set = set()
    t_add, t_rem = _edit_tags(db, post, user, _clean(tags_add), _clean(tags_remove), touched)
    c_add, c_rem = _edit_names(
        db, post, user, "characters", _clean(characters_add), _clean(characters_remove)
    )
    s_add, s_rem = _edit_names(db, post, user, "series", _clean(series_add), _clean(series_remove))
    added = t_add + c_add + s_add
    removed = t_rem + c_rem + s_rem

    if t_add or t_rem:
        db.flush()
        confirmed = (
            db.query(BooruTag.name)
            .join(PostTag, PostTag.tag_id == BooruTag.id)
            .filter(PostTag.post_id == post.id, PostTag.state == "c")
            .order_by(BooruTag.name)
            .all()
        )
        post.tags = [n[0].replace("_", " ") for n in confirmed]

    now = datetime.utcnow()
    if mark_reviewed is True and post.reviewed_at is None:
        post.reviewed_at = now
        post.reviewed_by = user.id
        db.add(
            PostReview(
                post_id=post.id,
                user_id=user.id,
                action="review",
                added=added,
                removed=removed,
                created_at=now,
            )
        )
    elif mark_reviewed is False and post.reviewed_at is not None:
        post.reviewed_at = None
        post.reviewed_by = None
        db.add(
            PostReview(
                post_id=post.id,
                user_id=user.id,
                action="unreview",
                added=added,
                removed=removed,
                created_at=now,
            )
        )
    elif mark_reviewed is True and (added or removed):
        db.add(
            PostReview(
                post_id=post.id,
                user_id=user.id,
                action="edit",
                added=added,
                removed=removed,
                created_at=now,
            )
        )
    if added or removed or mark_reviewed is not None:
        post.updated_at = now

    db.flush()
    recompute_active(db, [post.id])
    refresh_counts(db, touched)
    db.commit()
    db.refresh(post)
    logger.info(
        "[TAGS] %s post %s: +%s -%s reviewed=%s",
        user.patreon_username,
        post.id,
        added,
        removed,
        post.reviewed_at is not None,
    )
    return {"added": added, "removed": removed}


def undo_tag_history(db: Session, post: Post, action: str, value: str) -> None:
    """Reverse one tag entry of edit_history (admin undo)."""
    tag = find_tag(db, value)
    if tag is None:
        return
    row = db.get(PostTag, (post.id, tag.id))
    if action == "ADD":
        if row is not None:
            if row.score is None:  # a human-only tag: nothing else to keep
                db.delete(row)
            else:
                row.state = "s"
    elif action == "DELETE":
        if row is not None:
            row.state = "c"
        else:
            db.add(PostTag(post_id=post.id, tag_id=tag.id, state="c", active=True))
    db.flush()
    confirmed = (
        db.query(BooruTag.name)
        .join(PostTag, PostTag.tag_id == BooruTag.id)
        .filter(PostTag.post_id == post.id, PostTag.state == "c")
        .order_by(BooruTag.name)
        .all()
    )
    post.tags = [n[0].replace("_", " ") for n in confirmed]
    recompute_active(db, [post.id])
    refresh_counts(db, [tag.id])


# ---------------------------------------------------------------------------
# Review queue and numbers
# ---------------------------------------------------------------------------


def next_unreviewed(db: Session, skip: Optional[List[int]] = None) -> Optional[Post]:
    """The next published post nobody has reviewed: newest first, fewest model tags to check last."""
    q = db.query(Post).filter(Post.status == "published", Post.reviewed_at.is_(None))
    if skip:
        q = q.filter(~Post.id.in_(skip[-300:]))
    return q.order_by(Post.timestamp.desc()).first()


def progress(db: Session) -> dict:
    row = db.execute(
        text(
            "SELECT COUNT(*) FILTER (WHERE reviewed_at IS NOT NULL), COUNT(*) "
            "FROM posts WHERE status = 'published'"
        )
    ).one()
    return {"reviewed": int(row[0]), "total": int(row[1])}


def reviewer_stats(db: Session, days: int = 30) -> List[dict]:
    """Admin view: per user, posts reviewed, tag/name edits and last activity."""
    rows = db.execute(
        text(
            """
            SELECT u.id, COALESCE(u.patreon_username, 'Anonymous') AS username,
                   COALESCE(r.reviews, 0) AS reviews, COALESCE(r.recent, 0) AS recent_reviews,
                   COALESCE(e.edits, 0) AS edits, GREATEST(r.last_at, e.last_at) AS last_active
            FROM users u
            LEFT JOIN (
                SELECT user_id, COUNT(*) FILTER (WHERE action = 'review') AS reviews,
                       COUNT(*) FILTER (WHERE action = 'review' AND created_at > NOW() - make_interval(days => :days)) AS recent,
                       MAX(created_at) AS last_at
                FROM post_reviews GROUP BY user_id
            ) r ON r.user_id = u.id
            LEFT JOIN (
                SELECT suggester_id, COUNT(*) AS edits, MAX(applied_at) AS last_at
                FROM edit_history WHERE action <> 'REJECTED' GROUP BY suggester_id
            ) e ON e.suggester_id = u.id
            WHERE r.reviews IS NOT NULL OR e.edits IS NOT NULL
            ORDER BY COALESCE(r.reviews, 0) DESC, COALESCE(e.edits, 0) DESC
            """
        ),
        {"days": days},
    ).fetchall()
    return [
        {
            "user_id": r.id,
            "username": r.username,
            "reviews": int(r.reviews),
            "recent_reviews": int(r.recent_reviews),
            "edits": int(r.edits),
            "last_active": r.last_active,
        }
        for r in rows
    ]
