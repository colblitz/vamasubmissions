#!/usr/bin/env python3
"""Check that every .png thumbnail URL of the posts has a .webp file next to the PNG (before switching the URLs).

  python scripts/check_webp.py [static_dir]      # default: backend/static/thumbnails
Exit status 1 if any WebP is missing or empty.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402

root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "static", "thumbnails")
db = SessionLocal()
urls = [r[0] for r in db.execute(text("SELECT unnest(thumbnail_urls) FROM posts UNION SELECT thumbnail_url FROM posts WHERE thumbnail_url IS NOT NULL"))]
have = set(os.listdir(root))
pngs = [u for u in urls if u.endswith(".png")]
missing = []
for u in pngs:
    name = u.rsplit("/", 1)[-1][:-4] + ".webp"
    if name not in have or os.path.getsize(os.path.join(root, name)) == 0:
        missing.append(u)
print("png urls: %d, missing or empty webp: %d" % (len(pngs), len(missing)))
for u in missing[:10]:
    print("  ", u)
sys.exit(1 if missing else 0)
