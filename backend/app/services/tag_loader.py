"""Loading tags into the database: the booru vocabulary, the tagger's scores (from the patreon-vault
export) and the old human tags (posts.tags) as confirmed tags.

Everything here is idempotent. Rows a person has confirmed or rejected are never overwritten by a load.
"""

import csv
import io
import json
import logging
import os
from typing import Dict, List, Optional

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.booru_tag import CUSTOM_TAG_BASE
from app.services import tag_groups, tag_service
from app.utils.thumb_sizes import dims_for

logger = logging.getLogger(__name__)

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
VOCAB_CSV = os.path.join(DATA_DIR, "wd_vit_v3_selected_tags.csv")
HIDE_JSON = os.path.join(DATA_DIR, "booru_hide.json")

# Old human tags that are a booru tag under another name. Anything else that is not a booru tag
# becomes a custom tag with its own spelling (typos fixed).
LEGACY_TO_BOORU = {
    "stockings": "thighhighs",
    "bunny girl": "playboy_bunny",
    "buttplug": "butt_plug",
    "student uniform": "school_uniform",
    "sailor uniform": "serafuku",
    "shower": "shower_(place)",
    "piercings": "piercing",
    "braids": "braid",
    "qipao": "china_dress",
    "tattoos": "tattoo",
    "jean shorts": "denim_shorts",
    "devil wings": "demon_wings",
    "devil tail": "demon_tail",
    "heels": "high_heels",
    "sleep": "sleeping",
    "poledance": "pole_dancing",
    "fox tails": "fox_tail",
    "twin tails": "twintails",
    "gymnasium": "gym",
    "goth": "goth_fashion",
    "futa": "futanari",
    "urination": "peeing",
    "gym clothes": "gym_uniform",
    "ourdoors": "outdoors",
    "outdoor": "outdoors",
    "eye patch": "eyepatch",
    "chrismas": "christmas",
    "scars": "scar",
    "horn": "horns",
    "bikni": "bikini",
    "mini skirt": "miniskirt",
    "tan lines": "tan_lines",
    "officel ady": "office_lady",
    "labcoat": "labcoat",
    "glory hole": "glory_hole",
    "succubus": "succubus",
    "squirting": "squirting",
}
LEGACY_RENAMES = {
    "cemetary": "cemetery",
    "work out": "workout",
}  # custom tags with a corrected spelling


def _vocabulary() -> List[dict]:
    hidden = set(json.load(open(HIDE_JSON)))
    out = []
    with open(VOCAB_CSV, newline="") as f:
        for r in csv.DictReader(f):
            if r["category"] not in ("0", "4"):
                continue
            out.append(
                {
                    "id": int(r["tag_id"]),
                    "name": r["name"],
                    "category": int(r["category"]),
                    "hidden": r["name"] in hidden,
                }
            )
    return out


def load_vocabulary(db: Session) -> int:
    """Insert or refresh the booru vocabulary (general and character tags)."""
    rows = _vocabulary()
    for i in range(0, len(rows), 2000):
        db.execute(
            text(
                "INSERT INTO booru_tags (id, name, category, hidden) VALUES (:id, :name, :category, :hidden) "
                "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, "
                "hidden = EXCLUDED.hidden"
            ),
            rows[i : i + 2000],
        )
    db.commit()
    assign_groups(db)
    return len(rows)


def assign_groups(db: Session, log=print) -> dict:
    """Set booru_tags.group_slug for every general and custom tag from the map and rules (idempotent).
    Character tags are not grouped. Prints the most used tags that ended up in 'other'."""
    rows = db.execute(
        text("SELECT id, name, n_posts, group_slug FROM booru_tags WHERE category IN (0, 100)")
    ).fetchall()
    changes, unmapped, counts = [], [], {}
    for tag_id, name, n_posts, current in rows:
        group = tag_groups.group_of(name)
        counts[group] = counts.get(group, 0) + 1
        if group != current:
            changes.append({"id": tag_id, "g": group})
        if group == "other" and n_posts:
            unmapped.append((n_posts, name))
    for i in range(0, len(changes), 2000):
        db.execute(text("UPDATE booru_tags SET group_slug = :g WHERE id = :id"), changes[i : i + 2000])
    db.commit()
    unmapped.sort(reverse=True)
    if unmapped:
        log("unmapped, most used first: " + ", ".join(f"{n}:{c}" for c, n in unmapped[:25]))
    return {"changed": len(changes), "per_group": counts, "unmapped_in_use": len(unmapped)}


def _read_export(path: str):
    with open(path) as f:
        meta = json.loads(f.readline())["_meta"]
        by_post: Dict[str, list] = {}
        for line in f:
            r = json.loads(line)
            if isinstance(r, list):
                by_post.setdefault(r[0], []).append(r[1:])
    return meta, by_post


def load_scores(db: Session, path: str, batch_posts: int = 400, log=print) -> dict:
    """Load a tagger export (patreon-vault `tags export`) into post_tags as suggestions.

    For every post in the file that exists here: old suggestions are replaced; confirmed and rejected
    rows keep their state and only get the new scores. Posts that are not here are skipped."""
    meta, by_post = _read_export(path)
    ids = {
        r[0]: r[1]
        for r in db.execute(
            text("SELECT post_id, id FROM posts WHERE post_id = ANY(:p)"),
            {"p": list(meta["posts"])},
        )
    }
    posts = [p for p in meta["posts"] if p in ids]
    known = {r[0] for r in db.execute(text("SELECT id FROM booru_tags"))}
    n_rows, missing_tags = 0, set()
    for i in range(0, len(posts), batch_posts):
        chunk = posts[i : i + batch_posts]
        buf = io.StringIO()
        for p in chunk:
            for tag_id, score, n5, n7, n9 in by_post.get(p, []):
                if tag_id not in known:
                    missing_tags.add(tag_id)
                    continue
                buf.write("%d\t%d\t%d\t%d\t%d\t%d\n" % (ids[p], tag_id, score, n5, n7, n9))
                n_rows += 1
        buf.seek(0)
        cur = db.connection().connection.cursor()  # psycopg2 cursor in this session's transaction
        cur.execute(
            "CREATE TEMP TABLE IF NOT EXISTS load_tags (post_id INT, tag_id INT, score SMALLINT, "
            "n5 SMALLINT, n7 SMALLINT, n9 SMALLINT) ON COMMIT DROP"
        )
        cur.execute("TRUNCATE load_tags")
        cur.copy_expert("COPY load_tags FROM STDIN", buf)
        pids = [ids[p] for p in chunk]
        cur.execute("DELETE FROM post_tags WHERE state = 's' AND post_id = ANY(%s)", (pids,))
        cur.execute(
            "INSERT INTO post_tags (post_id, tag_id, state, score, n5, n7, n9) "
            "SELECT post_id, tag_id, 's', score, n5, n7, n9 FROM load_tags "
            "ON CONFLICT (post_id, tag_id) DO UPDATE SET score = EXCLUDED.score, n5 = EXCLUDED.n5, "
            "n7 = EXCLUDED.n7, n9 = EXCLUDED.n9"
        )
        cur.close()
        tag_service.recompute_active(db, pids)
        db.commit()
        log("  loaded %d / %d posts" % (min(i + batch_posts, len(posts)), len(posts)))
    tag_service.refresh_counts(db)
    db.commit()
    return {
        "posts_in_file": len(meta["posts"]),
        "posts_loaded": len(posts),
        "posts_not_here": len(meta["posts"]) - len(posts),
        "rows": n_rows,
        "unknown_tags": len(missing_tags),
    }


def _target_for_legacy(
    db: Session, old: str, vocab_names: set, custom_cache: Dict[str, int]
) -> int:
    """Tag id for an old human tag: the booru tag it maps to, a booru tag of the same name, or a custom tag."""
    key = tag_service.tag_key(old)
    target = LEGACY_TO_BOORU.get(key) or LEGACY_RENAMES.get(key) or key
    for name in (target, target.replace(" ", "_")):
        if name in vocab_names:
            return db.execute(
                text("SELECT id FROM booru_tags WHERE name = :n"), {"n": name}
            ).scalar()
    custom = (
        old.strip() if target == key else target.replace("_", " ")
    )  # keep the spelling people used
    if custom in custom_cache:
        return custom_cache[custom]
    row = db.execute(
        text("SELECT id FROM booru_tags WHERE LOWER(name) = :n"), {"n": custom.lower()}
    ).scalar()
    if row is None:
        top = db.execute(text("SELECT COALESCE(MAX(id), 0) FROM booru_tags")).scalar()
        row = max(top, CUSTOM_TAG_BASE - 1) + 1
        db.execute(
            text("INSERT INTO booru_tags (id, name, category, group_slug) VALUES (:id, :n, 100, :g)"),
            {"id": row, "n": custom, "g": tag_groups.group_of(custom)},
        )
    custom_cache[custom] = row
    return row


def convert_legacy_tags(db: Session, log=print) -> dict:
    """posts.tags (what people tagged before) -> confirmed tags; those posts count as reviewed.

    Leaves posts.tags as it is, except for the corrected spelling. Old names stay searchable through
    value_aliases (stockings -> thighhighs)."""
    vocab_names = {r["name"] for r in _vocabulary()}
    custom_cache: Dict[str, int] = {}
    posts = db.execute(
        text(
            "SELECT id, tags FROM posts WHERE tags IS NOT NULL AND array_length(tags, 1) > 0 ORDER BY id"
        )
    ).fetchall()
    n_tags = n_posts = 0
    alias_pairs = {}
    for post_id, tags in posts:
        confirmed_labels: List[str] = []
        for old in tags:
            tag_id = _target_for_legacy(db, old, vocab_names, custom_cache)
            db.execute(
                text(
                    "INSERT INTO post_tags (post_id, tag_id, state) VALUES (:p, :t, 'c') "
                    "ON CONFLICT (post_id, tag_id) DO UPDATE SET state = 'c'"
                ),
                {"p": post_id, "t": tag_id},
            )
            label = db.execute(
                text("SELECT REPLACE(name, '_', ' ') FROM booru_tags WHERE id = :t"), {"t": tag_id}
            ).scalar()
            confirmed_labels.append(label)
            n_tags += 1
            if label.lower() != old.lower():
                alias_pairs[old] = label
        db.execute(
            text(
                "UPDATE posts SET tags = :labels, reviewed_at = COALESCE(reviewed_at, NOW()) WHERE id = :p"
            ),
            {"labels": sorted(set(confirmed_labels)), "p": post_id},
        )
        db.execute(
            text(
                "INSERT INTO post_reviews (post_id, user_id, action, added) "
                "SELECT :p, NULL, 'legacy', :labels WHERE NOT EXISTS "
                "(SELECT 1 FROM post_reviews WHERE post_id = :p AND action = 'legacy')"
            ),
            {"p": post_id, "labels": sorted(set(confirmed_labels))},
        )
        n_posts += 1
        if n_posts % 1000 == 0:
            log("  converted %d posts" % n_posts)
    for old, label in alias_pairs.items():
        db.execute(
            text(
                "INSERT INTO value_aliases (field_type, canonical_value, alias_value) "
                "VALUES ('tags', :c, :a) ON CONFLICT (field_type, alias_value) DO NOTHING"
            ),
            {"c": label, "a": old},
        )
    tag_service.recompute_active(db, [p[0] for p in posts])
    tag_service.refresh_counts(db)
    db.commit()
    return {
        "posts": n_posts,
        "tags": n_tags,
        "custom_tags": len(custom_cache),
        "aliases": len(alias_pairs),
    }


def apply_pending_suggestions(db: Session, log=print) -> dict:
    """The old approval queue is gone: apply what is still pending (as the person who suggested it)."""
    from app.models.post import Post
    from app.models.user import User

    rows = db.execute(
        text(
            "SELECT id, post_id, suggester_id, field_name, action, value FROM post_edits "
            "WHERE status = 'pending' ORDER BY id"
        )
    ).fetchall()
    applied = 0
    for edit_id, post_id, suggester_id, field, action, value in rows:
        post = db.get(Post, post_id)
        user = db.get(User, suggester_id) if suggester_id else None
        if post is None or user is None:
            continue
        add = [value] if action == "ADD" else []
        rem = [value] if action == "DELETE" else []
        try:
            kw = {f"{field}_add": add, f"{field}_remove": rem}
            tag_service.apply_changes(db, post, user, **kw)
        except Exception as e:  # an unknown tag name etc.: leave a note, keep going
            db.rollback()
            log("  could not apply edit %s (%s %s %s): %s" % (edit_id, action, field, value, e))
            continue
        db.execute(
            text("UPDATE post_edits SET status = 'approved', approved_at = NOW() WHERE id = :i"),
            {"i": edit_id},
        )
        db.commit()
        applied += 1
    return {"pending": len(rows), "applied": applied}


def stats(db: Session) -> dict:
    q = lambda s: db.execute(text(s)).scalar()  # noqa: E731
    return {
        "tags": q("SELECT COUNT(*) FROM booru_tags"),
        "custom_tags": q("SELECT COUNT(*) FROM booru_tags WHERE category = 100"),
        "post_tags": q("SELECT COUNT(*) FROM post_tags"),
        "confirmed": q("SELECT COUNT(*) FROM post_tags WHERE state = 'c'"),
        "active": q("SELECT COUNT(*) FROM post_tags WHERE active"),
        "posts_with_tags": q("SELECT COUNT(DISTINCT post_id) FROM post_tags"),
        "reviewed_posts": q("SELECT COUNT(*) FROM posts WHERE reviewed_at IS NOT NULL"),
    }


# ---------------------------------------------------------------------------
# Names (characters / series) from the patreon-vault title matching
# ---------------------------------------------------------------------------


def load_names(db: Session, path: str, log=print) -> dict:
    """Load `vault prod-export labels` rows.

    Confirmed names are added to posts nobody has reviewed yet (unless a person removed that name from the
    post before); suggested names are stored for the review screen. Reviewed posts only get suggestions."""
    rows = [json.loads(line) for line in open(path)]
    ids = {
        r[0]: (r[1], r[2] is not None)
        for r in db.execute(
            text("SELECT post_id, id, reviewed_at FROM posts WHERE post_id = ANY(:p)"),
            {"p": sorted({r["p"] for r in rows})},
        )
    }
    removed = {
        (r[0], r[1], r[2].lower())
        for r in db.execute(
            text(
                "SELECT post_id, field_name, value FROM edit_history "
                "WHERE action = 'DELETE' AND field_name IN ('characters', 'series')"
            )
        )
    }
    field = {"character": "characters", "series": "series"}
    added = suggested = 0
    touched = set()
    db.execute(text("DELETE FROM post_name_suggestions WHERE source = 'vault'"))
    for r in rows:
        if r["p"] not in ids or r["st"] == "rejected":
            continue
        post_id, reviewed = ids[r["p"]]
        f = field[r["k"]]
        value = (r["v"] or "").strip()
        if not value:
            continue
        have = (
            db.execute(text(f"SELECT {f} FROM posts WHERE id = :i"), {"i": post_id}).scalar() or []
        )
        if any(v.lower() == value.lower() for v in have):
            continue
        if r["st"] == "confirmed" and not reviewed and (post_id, f, value.lower()) not in removed:
            db.execute(
                text(
                    f"UPDATE posts SET {f} = array_append({f}, :v), updated_at = NOW() WHERE id = :i"
                ),
                {"v": value, "i": post_id},
            )
            db.execute(
                text(
                    "INSERT INTO edit_history (post_id, suggester_id, approver_id, field_name, action, value) "
                    "VALUES (:i, NULL, NULL, :f, 'ADD', :v)"
                ),
                {"i": post_id, "f": f, "v": value},
            )
            added += 1
            touched.add(post_id)
        elif r["st"] in ("suggested", "confirmed"):
            db.execute(
                text(
                    "INSERT INTO post_name_suggestions (post_id, kind, value, score) VALUES (:i, :k, :v, :s) "
                    "ON CONFLICT (post_id, kind, value) DO UPDATE SET score = EXCLUDED.score"
                ),
                {"i": post_id, "k": r["k"], "v": value, "s": r.get("s")},
            )
            suggested += 1
    db.commit()
    log("  names added to %d posts" % len(touched))
    return {
        "rows": len(rows),
        "names_added": added,
        "suggestions": suggested,
        "posts_touched": len(touched),
    }


# ---------------------------------------------------------------------------
# New posts from the vault
# ---------------------------------------------------------------------------


def publish_new_posts(
    db: Session, path: str, status: str = "published", log=print, thumb_dir: Optional[str] = None
) -> dict:
    """Insert the posts of a `vault prod-export posts` file that this site does not have yet.

    The thumbnails (<post>-t-NNN-<hash>.webp) must already be in static/thumbnails. They start as
    unreviewed posts; their tags come from `load_tags.py scores` and their names from `load_names`.
    Each post also gets the pixel sizes of its thumbnails (read from `thumb_dir`)."""
    thumb_dir = thumb_dir or os.environ.get("THUMB_DIR") or os.path.join(BACKEND_DIR, "static", "thumbnails")
    rows = [json.loads(line) for line in open(path)]
    have = {r[0] for r in db.execute(text("SELECT post_id FROM posts"))}
    n = 0
    for r in rows:
        if r["post_id"] in have or not r["thumbs"]:
            continue
        urls = ["/static/thumbnails/" + t for t in r["thumbs"]]
        db.execute(
            text(
                "INSERT INTO posts (post_id, title, patreon_url, timestamp, thumbnail_url, thumbnail_urls, status, "
                "characters, series, tags, thumbnail_dims, created_at, updated_at) VALUES (:pid, :title, :url, :ts, "
                ":first, :urls, :status, '{}', '{}', '{}', CAST(:dims AS jsonb), NOW(), NOW()) "
                "ON CONFLICT (post_id) DO NOTHING"
            ),
            {
                "pid": r["post_id"],
                "title": r["title"] or "Untitled",
                "url": r["url"] or "https://www.patreon.com/posts/" + r["post_id"],
                "ts": r["published_at"],
                "first": urls[0],
                "urls": urls,
                "dims": json.dumps(dims_for(urls, thumb_dir)),
                "status": status,
            },
        )
        n += 1
    db.commit()
    log("  inserted %d new posts" % n)
    return {"in_file": len(rows), "inserted": n}
