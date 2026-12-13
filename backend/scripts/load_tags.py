#!/usr/bin/env python3
"""Load tags into the database. Run on the machine that has the database (uses DATABASE_URL / .env).

  python scripts/load_tags.py vocab                  # the booru vocabulary (general + character tags)
  python scripts/load_tags.py scores FILE            # tagger export from patreon-vault (`vault tags export`)
  python scripts/load_tags.py legacy                 # posts.tags -> confirmed tags, those posts count as reviewed
  python scripts/load_tags.py pending                # apply the old pending edit suggestions
  python scripts/load_tags.py names FILE             # names from `vault prod-export labels`
  python scripts/load_tags.py posts FILE             # new posts from `vault prod-export posts` (thumbnails must be uploaded)
  python scripts/load_tags.py publish-pending        # pending posts -> published (they show up unreviewed)
  python scripts/load_tags.py groups                 # semantic group of every tag (app/data/tag_groups.json + rules)
  python scripts/load_tags.py recount                # n_posts of every tag, active flags of every post
  python scripts/load_tags.py stats

Everything is idempotent; confirmed and rejected tags are never overwritten by a load.
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.services import tag_loader, tag_service  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "action",
        choices=[
            "vocab",
            "scores",
            "legacy",
            "pending",
            "names",
            "posts",
            "publish-pending",
            "groups",
            "recount",
            "stats",
        ],
    )
    ap.add_argument("file", nargs="?")
    args = ap.parse_args()
    db = SessionLocal()
    try:
        if args.action == "vocab":
            print("vocabulary rows:", tag_loader.load_vocabulary(db))
        elif args.action == "scores":
            if not args.file:
                sys.exit("scores needs the export file")
            print(tag_loader.load_scores(db, args.file))
        elif args.action == "legacy":
            print(tag_loader.convert_legacy_tags(db))
        elif args.action == "pending":
            print(tag_loader.apply_pending_suggestions(db))
        elif args.action == "names":
            if not args.file:
                sys.exit("names needs the export file")
            print(tag_loader.load_names(db, args.file))
        elif args.action == "posts":
            if not args.file:
                sys.exit("posts needs the export file")
            print(tag_loader.publish_new_posts(db, args.file))
        elif args.action == "publish-pending":
            n = db.execute(
                text(
                    "UPDATE posts SET status = 'published', updated_at = NOW() WHERE status = 'pending'"
                )
            ).rowcount
            db.commit()
            print("published", n)
        elif args.action == "groups":
            print(tag_loader.assign_groups(db))
        elif args.action == "recount":
            ids = [r[0] for r in db.execute(text("SELECT id FROM posts"))]
            for i in range(0, len(ids), 1000):
                tag_service.recompute_active(db, ids[i : i + 1000])
            tag_service.refresh_counts(db)
            db.commit()
        print(tag_loader.stats(db))
    finally:
        db.close()


if __name__ == "__main__":
    main()
