#!/usr/bin/env python3
"""Make the blurred twins (static/blur/<post>-b-NNN.webp) that guests see, for thumbnails that don't have one yet.

New uploads get theirs from vault_receive.py; this is for the thumbnails that were already here, and a catch-up if one failed.
Safe to re-run: existing blurs are skipped unless --force (use it after changing the blur in app/utils/blur.py).

    python scripts/make_blurs.py                 # all thumbnails in static/thumbnails
    python scripts/make_blurs.py --limit 200     # try a few first
    python scripts/make_blurs.py --force         # redo all
    python scripts/make_blurs.py --check         # only count what is missing
"""

import argparse
import os
import sys
import time
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from PIL import Image  # noqa: E402

from app.utils.blur import blur_filename, make_blur_webp, parse_thumb_name  # noqa: E402

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXT_PREFERENCE = {".webp": 0, ".png": 1, ".jpg": 2, ".jpeg": 2, ".gif": 3}


def plan(thumb_dir, blur_dir, force):
    """{blur file name: thumbnail path} for the blurs to make; a post's WebP is preferred over a leftover PNG."""
    chosen = {}
    for name in sorted(os.listdir(thumb_dir)):
        ext = os.path.splitext(name)[1].lower()
        parsed = parse_thumb_name(name)
        if not parsed or ext not in EXT_PREFERENCE:
            continue
        out = blur_filename(*parsed)
        best = chosen.get(out)
        if best is None or EXT_PREFERENCE[ext] < EXT_PREFERENCE[os.path.splitext(best)[1].lower()]:
            chosen[out] = name
    return {
        out: os.path.join(thumb_dir, name)
        for out, name in chosen.items()
        if force or not os.path.exists(os.path.join(blur_dir, out))
    }


def work(args):
    src, dest = args
    try:
        with Image.open(src) as im:
            data = make_blur_webp(im)
        tmp = dest + ".part"
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, dest)
        return None
    except Exception as e:
        return "%s: %s" % (os.path.basename(src), str(e)[:100])


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--thumbs", default=os.path.join(BACKEND, "static", "thumbnails"))
    ap.add_argument("--blur", default=None, help="default: ../blur next to the thumbnails")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) // 2))
    a = ap.parse_args()
    blur_dir = a.blur or os.path.join(os.path.dirname(os.path.abspath(a.thumbs)), "blur")

    todo = plan(a.thumbs, blur_dir, a.force)
    print("%d blurs to make (into %s)" % (len(todo), blur_dir))
    if a.check or not todo:
        return
    items = [(src, os.path.join(blur_dir, out)) for out, src in sorted(todo.items())]
    if a.limit:
        items = items[: a.limit]
    os.makedirs(blur_dir, exist_ok=True)
    os.nice(10)
    start, failed = time.time(), []
    with Pool(a.workers) as pool:
        for i, err in enumerate(pool.imap_unordered(work, items, chunksize=50), 1):
            if err:
                failed.append(err)
            if i % 5000 == 0:
                print("  %d / %d  (%.0fs)" % (i, len(items), time.time() - start), flush=True)
    print(
        "made %d in %.0fs, %d failed" % (len(items) - len(failed), time.time() - start, len(failed))
    )
    for f in failed[:20]:
        print("  FAILED", f)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
