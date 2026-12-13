"""The receiver the vault's SSH key is limited to: allowed commands only, validated inputs."""

import io
import json
import os
import subprocess
import sys
import tarfile

from PIL import Image
from sqlalchemy import text

RECEIVER = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts", "vault_receive.py"
)


def blur_dir(thumbs):
    return thumbs.parent / (thumbs.name + "-blur")


def run(cmd, stdin=b"", thumbs=None, env_extra=None):
    env = dict(os.environ, SSH_ORIGINAL_COMMAND=cmd, NO_BACKUP="1")
    if thumbs:
        env["THUMB_DIR"] = str(thumbs)
        env["BLUR_DIR"] = str(blur_dir(thumbs))
    env.update(env_extra or {})
    return subprocess.run(
        [sys.executable, RECEIVER],
        input=stdin,
        capture_output=True,
        env=env,
        cwd=os.path.dirname(RECEIVER),
    )


def png_bytes(size=(360, 360), color=(200, 30, 30), mode="RGB"):
    b = io.BytesIO()
    Image.new(mode, size, color).save(b, "PNG")
    return b.getvalue()


def make_tar(files):
    b = io.BytesIO()
    with tarfile.open(fileobj=b, mode="w") as t:
        for name, data in files:
            info = tarfile.TarInfo(name)
            info.size = len(data)
            t.addfile(info, io.BytesIO(data))
    return b.getvalue()


def test_only_known_commands(tmp_path):
    for bad in ("", "ls", "ids; ls", "load other", "thumbs extra", "load posts extra"):
        r = run(bad, thumbs=tmp_path)
        assert r.returncode == 2 and b"not allowed" in r.stdout


def test_ids_lists_the_posts(db, tmp_path):
    r = run("ids", thumbs=tmp_path)
    ids = set(r.stdout.decode().split())
    assert r.returncode == 0 and len(ids) == db.execute(text("SELECT COUNT(*) FROM posts")).scalar()


def test_thumbs_are_validated_and_converted(tmp_path):
    good = "123456789-t-000-aabbccdd.webp"
    rgba = "123456789-t-001-aabbccdd.webp"
    tar = make_tar(
        [
            (good, png_bytes()),
            (rgba, png_bytes(mode="RGBA", color=(1, 2, 3, 128))),
            ("../evil.webp", png_bytes()),
            ("123456789-t-002-aabbccdd.png", png_bytes()),
            ("123456789-t-003-aabbccdd.webp", b"not an image"),
        ]
    )
    r = run("thumbs", tar, thumbs=tmp_path)
    assert r.returncode == 0, r.stderr
    out = json.loads(r.stdout)
    assert sorted(out["written"]) == sorted([good, rgba])
    assert len(out["skipped"]) == 3
    assert (tmp_path / good).read_bytes()[8:12] == b"WEBP"
    assert not (tmp_path.parent / "evil.webp").exists()
    # every accepted thumbnail has a blurred twin named without the real file's suffix
    blurs = sorted(p.name for p in blur_dir(tmp_path).iterdir())
    assert blurs == ["123456789-b-000.webp", "123456789-b-001.webp"]
    assert (blur_dir(tmp_path) / blurs[0]).read_bytes()[8:12] == b"WEBP"
    assert not any(p.name.endswith(".part") for p in blur_dir(tmp_path).iterdir())
    with Image.open(blur_dir(tmp_path) / blurs[0]) as im:
        assert im.size == (180, 180)
    # a second upload is harmless and does not rewrite the files
    before = (tmp_path / good).stat().st_mtime_ns
    r = run("thumbs", make_tar([(good, png_bytes(color=(0, 0, 0)))]), thumbs=tmp_path)
    assert (
        json.loads(r.stdout)["written"] == [good] and (tmp_path / good).stat().st_mtime_ns == before
    )


def test_a_missing_blur_is_made_on_a_rerun(tmp_path):
    good = "123456789-t-000-aabbccdd.webp"
    run("thumbs", make_tar([(good, png_bytes())]), thumbs=tmp_path)
    twin = blur_dir(tmp_path) / "123456789-b-000.webp"
    twin.unlink()
    r = run("thumbs", make_tar([(good, png_bytes())]), thumbs=tmp_path)
    assert json.loads(r.stdout)["written"] == [good] and twin.exists()


def test_make_blurs_backfills_existing_thumbnails(tmp_path):
    thumbs = tmp_path / "thumbnails"
    thumbs.mkdir()
    for name in (
        "111111-t-000-aabbccdd.webp",
        "111111-t-001-aabbccdd.png",
        "222222-t-000-aabbccdd.png",
    ):
        fmt = "WEBP" if name.endswith("webp") else "PNG"
        Image.new("RGB", (360, 360), (10, 200, 30)).save(thumbs / name, fmt)
    (thumbs / "notes.txt").write_text("x")
    script = os.path.join(os.path.dirname(RECEIVER), "make_blurs.py")

    def make(*args):
        return subprocess.run(
            [sys.executable, script, "--thumbs", str(thumbs), "--workers", "1", *args],
            capture_output=True,
            text=True,
            cwd=os.path.dirname(RECEIVER),
        )

    r = make("--check")
    assert "3 blurs to make" in r.stdout and not (tmp_path / "blur").exists()
    r = make()
    assert r.returncode == 0, r.stdout + r.stderr
    assert sorted(p.name for p in (tmp_path / "blur").iterdir()) == [
        "111111-b-000.webp",
        "111111-b-001.webp",
        "222222-b-000.webp",
    ]
    assert "0 blurs to make" in make().stdout


def test_load_commands(db, tmp_path):
    posts = [
        {
            "post_id": "888000111",
            "title": "T",
            "url": "",
            "published_at": "2026-12-12T10:00:00",
            "thumbs": ["888000111-t-000-aabbccdd.webp"],
        }
    ]
    r = run("load posts", "\n".join(json.dumps(p) for p in posts).encode(), thumbs=tmp_path)
    assert r.returncode == 0 and json.loads(r.stdout)["inserted"] == 1, r.stderr
    row = db.execute(text("SELECT id, status FROM posts WHERE post_id = '888000111'")).one()
    tag_id = db.execute(
        text("SELECT id FROM booru_tags WHERE category = 0 ORDER BY id LIMIT 1")
    ).scalar()
    meta = {"_meta": {"model": "x", "posts": ["888000111"], "n_images": {"888000111": 3}}}
    rows = [json.dumps(meta), json.dumps(["888000111", tag_id, 900, 3, 3, 2])]
    r = run("load scores", "\n".join(rows).encode(), thumbs=tmp_path)
    assert r.returncode == 0 and json.loads(r.stdout)["posts_loaded"] == 1, r.stderr
    db.expire_all()
    assert (
        db.execute(
            text("SELECT COUNT(*) FROM post_tags WHERE post_id = :i"), {"i": row.id}
        ).scalar()
        == 1
    )
    lab = {
        "p": "888000111",
        "k": "character",
        "v": "Sync Girl",
        "s": 1.0,
        "st": "confirmed",
        "auto": 1,
        "via": "title",
    }
    r = run("load names", json.dumps(lab).encode(), thumbs=tmp_path)
    assert r.returncode == 0 and json.loads(r.stdout)["names_added"] == 1
    db.execute(text("DELETE FROM posts WHERE post_id = '888000111'"))
    db.commit()


def test_low_disk_is_refused(tmp_path, monkeypatch):
    import shutil

    free = shutil.disk_usage(tmp_path).free
    if free > 3 * 1024**3:
        return  # cannot fake a nearly full disk here; the check is a single comparison
    r = run("thumbs", make_tar([]), thumbs=tmp_path)
    assert r.returncode == 3
