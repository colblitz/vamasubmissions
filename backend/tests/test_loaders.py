"""Loaders: names from the vault, new posts, scores (twice, to check it is idempotent)."""

import json

from PIL import Image
from sqlalchemy import text

from app.services import tag_loader


def _post(db, where):
    return db.execute(
        text(f"SELECT id, post_id FROM posts WHERE {where} ORDER BY id LIMIT 1")
    ).one()


def test_names_are_added_to_unreviewed_posts_and_suggested(db, tmp_path):
    pid, ext = _post(db, "status = 'published' AND reviewed_at IS NULL AND characters = '{}'")
    rid, rext = _post(db, "reviewed_at IS NOT NULL AND array_length(characters, 1) > 0")
    rows = [
        {
            "p": ext,
            "k": "character",
            "v": "Test Heroine",
            "s": 1.0,
            "st": "confirmed",
            "auto": 1,
            "via": "title",
        },
        {
            "p": ext,
            "k": "series",
            "v": "Test Saga",
            "s": 0.9,
            "st": "suggested",
            "auto": 0,
            "via": "title",
        },
        {
            "p": ext,
            "k": "series",
            "v": "Rejected Saga",
            "s": 0.5,
            "st": "rejected",
            "auto": 0,
            "via": "title",
        },
        {
            "p": rext,
            "k": "character",
            "v": "Reviewed Person",
            "s": 1.0,
            "st": "confirmed",
            "auto": 1,
            "via": "title",
        },
    ]
    f = tmp_path / "labels.jsonl"
    f.write_text("\n".join(json.dumps(r) for r in rows))
    res = tag_loader.load_names(db, str(f), log=lambda *a: None)
    assert res["names_added"] == 1
    assert (
        "Test Heroine"
        in db.execute(text("SELECT characters FROM posts WHERE id = :i"), {"i": pid}).scalar()
    )
    sugg = db.execute(
        text("SELECT kind, value FROM post_name_suggestions WHERE post_id = :i"), {"i": pid}
    ).all()
    assert ("series", "Test Saga") in sugg and ("series", "Rejected Saga") not in sugg
    # a reviewed post is not changed, its name is only suggested
    assert (
        "Reviewed Person"
        not in db.execute(text("SELECT characters FROM posts WHERE id = :i"), {"i": rid}).scalar()
    )
    assert db.execute(
        text(
            "SELECT 1 FROM post_name_suggestions WHERE post_id = :i AND value = 'Reviewed Person'"
        ),
        {"i": rid},
    ).first()
    # loading again changes nothing; a name a person removed is not put back
    assert tag_loader.load_names(db, str(f), log=lambda *a: None)["names_added"] == 0
    db.execute(text("UPDATE posts SET characters = '{}' WHERE id = :i"), {"i": pid})
    db.execute(
        text(
            "INSERT INTO edit_history (post_id, suggester_id, approver_id, field_name, action, value) "
            "VALUES (:i, NULL, NULL, 'characters', 'DELETE', 'Test Heroine')"
        ),
        {"i": pid},
    )
    db.commit()
    assert tag_loader.load_names(db, str(f), log=lambda *a: None)["names_added"] == 0


def test_new_posts_are_inserted_once(db, tmp_path):
    rows = [
        {
            "post_id": "999000111",
            "title": "A new post",
            "url": "https://www.patreon.com/posts/999000111",
            "published_at": "2026-12-01T10:00:00",
            "thumbs": ["999000111-t-000-aaaaaaaa.webp", "999000111-t-001-bbbbbbbb.webp"],
        },
        {
            "post_id": "999000112",
            "title": "no thumbs",
            "url": "",
            "published_at": "2026-12-01T10:00:00",
            "thumbs": [],
        },
    ]
    f = tmp_path / "posts.jsonl"
    f.write_text("\n".join(json.dumps(r) for r in rows))
    thumbs = tmp_path / "thumbs"
    thumbs.mkdir()
    Image.new("RGB", (360, 480)).save(
        thumbs / "999000111-t-000-aaaaaaaa.webp"
    )  # the second is missing
    kw = {"log": lambda *a: None, "thumb_dir": str(thumbs)}
    assert tag_loader.publish_new_posts(db, str(f), **kw)["inserted"] == 1
    assert tag_loader.publish_new_posts(db, str(f), **kw)["inserted"] == 0
    dims = db.execute(text("SELECT thumbnail_dims FROM posts WHERE post_id = '999000111'")).scalar()
    assert dims == {"999000111-t-000-aaaaaaaa.webp": [360, 480]}
    row = db.execute(
        text(
            "SELECT status, thumbnail_url, thumbnail_urls, reviewed_at FROM posts WHERE post_id = '999000111'"
        )
    ).one()
    assert row.status == "published" and row.reviewed_at is None
    assert (
        row.thumbnail_url == "/static/thumbnails/999000111-t-000-aaaaaaaa.webp"
        and len(row.thumbnail_urls) == 2
    )
    db.execute(
        text("DELETE FROM posts WHERE post_id = '999000111'")
    )  # keep the review queue tests independent
    db.commit()


def test_scores_load_is_idempotent_and_keeps_confirmed(db, tmp_path):
    pid, ext = _post(
        db,
        "reviewed_at IS NOT NULL AND EXISTS (SELECT 1 FROM post_tags WHERE post_id = posts.id AND state = 'c')",
    )
    tag_id, state = db.execute(
        text("SELECT tag_id, state FROM post_tags WHERE post_id = :i AND state = 'c' LIMIT 1"),
        {"i": pid},
    ).one()
    meta = {"_meta": {"model": "x", "posts": [ext], "n_images": {ext: 3}}}
    rows = [[ext, tag_id, 900, 3, 3, 2], [ext, 1, 600, 1, 1, 0]]
    f = tmp_path / "s.jsonl"
    f.write_text("\n".join([json.dumps(meta)] + [json.dumps(r) for r in rows]))
    for _ in range(2):
        tag_loader.load_scores(db, str(f), log=lambda *a: None)
    got = db.execute(
        text("SELECT state, score, active FROM post_tags WHERE post_id = :i AND tag_id = :t"),
        {"i": pid, "t": tag_id},
    ).one()
    assert got.state == "c" and got.score == 900 and got.active
    # the post's old suggestions were replaced by the file's rows
    n = db.execute(
        text("SELECT COUNT(*) FROM post_tags WHERE post_id = :i AND state = 's'"), {"i": pid}
    ).scalar()
    assert n <= 1
