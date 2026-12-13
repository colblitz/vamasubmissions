#!/usr/bin/env python3
"""Receiver for the patreon-vault sync. It is the forced command of the vault's SSH key (see deployment-scripts/vault-receive.sh), so it
is the only thing that key can do. The command arrives in SSH_ORIGINAL_COMMAND:

  ids                       print the post ids of this site, one per line
  thumbs                    stdin: a tar of thumbnails named <post>-t-NNN-<8 hex>.webp (any image format inside); each is converted to WebP (q80)
                            into the thumbnails directory; existing files are left alone. Each also gets a blurred twin in static/blur
                            (<post>-b-NNN.webp, what guests see). Prints {"written": [...], "skipped": [...]}
  load posts|scores|names   stdin: the file written by `vault prod-export` / `vault tags export`; run the loader (tag_loader). Prints its counts

Nothing else is accepted. Inputs are size-limited and names are validated. The database is dumped (pg_dump, last 10 kept) before a load if the
last dump is more than 20 hours old. Environment (tests): THUMB_DIR, BLUR_DIR, BACKUP_DIR, NO_BACKUP=1.
"""

import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THUMB_DIR = os.environ.get("THUMB_DIR") or os.path.join(BACKEND, "static", "thumbnails")
BLUR_DIR = os.environ.get("BLUR_DIR") or os.path.join(os.path.dirname(THUMB_DIR), "blur")
BACKUP_DIR = os.environ.get("BACKUP_DIR") or os.path.expanduser("~/vamasubmissions-backups")
NAME_RE = re.compile(r"^\d{5,12}-t-\d{3}-[0-9a-f]{8}\.webp$")
MAX_MEMBER = 25 * 1024 * 1024
MAX_FILES = 6000
MAX_LOAD_BYTES = 150 * 1024 * 1024
MIN_FREE = 3 * 1024**3


def fail(msg, code=2):
    print(json.dumps({"error": msg}))
    sys.exit(code)


def cmd_ids():
    from sqlalchemy import text

    from app.core.database import SessionLocal

    db = SessionLocal()
    try:
        for (pid,) in db.execute(text("SELECT post_id FROM posts")):
            print(pid)
    finally:
        db.close()


def blur_path(name):
    from app.utils.blur import blur_filename, parse_thumb_name

    return os.path.join(BLUR_DIR, blur_filename(*parse_thumb_name(name)))


def write_blur(name, im):
    """Blurred twin of thumbnail `name`; best effort (scripts/make_blurs.py catches up)."""
    from app.utils.blur import make_blur_webp

    try:
        dest = blur_path(name)
        os.makedirs(BLUR_DIR, exist_ok=True)
        tmp = dest + ".part"
        with open(tmp, "wb") as f:
            f.write(make_blur_webp(im))
        os.replace(tmp, dest)
    except Exception as e:
        print("blur failed for %s: %s" % (name, str(e)[:80]), file=sys.stderr)


def cmd_thumbs():
    from PIL import Image

    if shutil.disk_usage(THUMB_DIR).free < MIN_FREE:
        fail("less than 3 GB free on the thumbnail volume: refusing the upload", 3)
    written, skipped = [], []
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as tar:
        for i, m in enumerate(tar):
            if i >= MAX_FILES:
                fail("too many files in one upload", 3)
            name = m.name
            if not m.isfile() or not NAME_RE.match(name) or m.size > MAX_MEMBER:
                skipped.append({"name": name[:80], "reason": "not accepted"})
                continue
            dest = os.path.join(THUMB_DIR, name)
            data = tar.extractfile(m).read()
            if os.path.exists(dest) and os.path.exists(blur_path(name)):
                written.append(name)  # already here (a re-run): counts as present
                continue
            try:
                im = Image.open(io.BytesIO(data))
                im.load()
                if max(im.size) > 6000:
                    raise ValueError("image too large")
                if not os.path.exists(dest):
                    tmp = dest + ".part"
                    im.convert("RGB").save(tmp, "WEBP", quality=80, method=4)
                    os.replace(tmp, dest)
                written.append(name)
                write_blur(name, im)
            except Exception as e:
                skipped.append({"name": name, "reason": str(e)[:80]})
    print(json.dumps({"written": written, "skipped": skipped}))


def maybe_backup():
    if os.environ.get("NO_BACKUP"):
        return
    os.makedirs(BACKUP_DIR, exist_ok=True)
    marker = os.path.join(BACKUP_DIR, ".last-sync-backup")
    if os.path.exists(marker) and time.time() - os.path.getmtime(marker) < 20 * 3600:
        return
    out = os.path.join(BACKUP_DIR, "pre-sync-%s.sql" % time.strftime("%Y%m%d-%H%M%S"))
    with open(out, "w") as f:
        subprocess.run(
            [
                "sudo",
                "-n",
                "-u",
                "postgres",
                "pg_dump",
                "--no-owner",
                "--no-acl",
                "vamasubmissions",
            ],
            stdout=f,
            check=True,
        )
    open(marker, "w").close()
    old = sorted(p for p in os.listdir(BACKUP_DIR) if p.startswith("pre-sync-"))[:-10]
    for p in old:
        os.remove(os.path.join(BACKUP_DIR, p))


def cmd_load(what):
    from app.core.database import SessionLocal
    from app.services import tag_loader

    with tempfile.NamedTemporaryFile("wb", suffix=".jsonl", delete=False) as f:
        n = 0
        while True:
            chunk = sys.stdin.buffer.read(1 << 20)
            if not chunk:
                break
            n += len(chunk)
            if n > MAX_LOAD_BYTES:
                os.unlink(f.name)
                fail("input too large", 3)
            f.write(chunk)
    try:
        maybe_backup()
        db = SessionLocal()
        try:
            quiet = lambda *a: None  # noqa: E731
            if what == "posts":
                res = tag_loader.publish_new_posts(db, f.name, log=quiet)
            elif what == "scores":
                res = tag_loader.load_scores(db, f.name, log=quiet)
            else:
                res = tag_loader.load_names(db, f.name, log=quiet)
        finally:
            db.close()
    finally:
        os.unlink(f.name)
    print(json.dumps(res))


def main():
    parts = (os.environ.get("SSH_ORIGINAL_COMMAND") or "").split()
    os.nice(0)
    if parts == ["ids"]:
        cmd_ids()
    elif parts == ["thumbs"]:
        cmd_thumbs()
    elif len(parts) == 2 and parts[0] == "load" and parts[1] in ("posts", "scores", "names"):
        cmd_load(parts[1])
    else:
        fail("command not allowed")


if __name__ == "__main__":
    main()
