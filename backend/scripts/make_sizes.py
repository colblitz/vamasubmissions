#!/usr/bin/env python3
"""Fill posts.thumbnail_dims (pixel size of every thumbnail) for the posts that don't have it yet.

New posts get theirs from publish_new_posts; this is for the posts that were already here, and a catch-up.
Safe to re-run: posts whose thumbnails all have a size are skipped unless --force.

    python scripts/make_sizes.py --check         # only count what is missing
    python scripts/make_sizes.py --limit 50      # try a few first
    python scripts/make_sizes.py                 # all posts
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.utils.thumb_sizes import dims_for, thumb_file_name  # noqa: E402

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--thumbs", default=os.path.join(BACKEND, "static", "thumbnails"))
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()

    db = SessionLocal()
    try:
        rows = db.execute(
            text("SELECT id, thumbnail_urls, thumbnail_dims FROM posts ORDER BY id")
        ).all()
        todo = []
        for pid, urls, dims in rows:
            urls = urls or []
            missing = any(thumb_file_name(u) not in (dims or {}) for u in urls)
            if urls and (missing or a.force):
                todo.append((pid, urls))
        print("%d of %d posts need sizes" % (len(todo), len(rows)))
        if a.check or not todo:
            return
        if a.limit:
            todo = todo[: a.limit]
        unreadable = 0
        for i, (pid, urls) in enumerate(todo, 1):
            dims = dims_for(urls, a.thumbs)
            unreadable += len(urls) - len(dims)
            db.execute(
                text("UPDATE posts SET thumbnail_dims = CAST(:d AS jsonb) WHERE id = :id"),
                {"d": json.dumps(dims), "id": pid},
            )
            if i % 200 == 0:
                db.commit()
                print("  %d / %d" % (i, len(todo)))
        db.commit()
        print("done: %d posts, %d thumbnails could not be read" % (len(todo), unreadable))
    finally:
        db.close()


if __name__ == "__main__":
    main()
