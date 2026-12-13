"""Thumbnail sizes: the helpers (the post API test is in test_guest.py, it needs the guest login)."""

from PIL import Image

from app.utils.blur import blur_with_sizes
from app.utils.thumb_sizes import dims_for, sizes_for


def test_dims_and_sizes_are_matched_by_file_name(tmp_path):
    Image.new("RGB", (360, 640)).save(tmp_path / "1-t-000-aaaaaaaa.webp")
    (tmp_path / "1-t-001-bbbbbbbb.webp").write_bytes(b"not an image")
    urls = [
        "/static/thumbnails/1-t-000-aaaaaaaa.webp",
        "/static/thumbnails/1-t-001-bbbbbbbb.webp",
        "/static/thumbnails/1-t-002-cccccccc.webp",
    ]
    dims = dims_for(urls, str(tmp_path))
    assert dims == {"1-t-000-aaaaaaaa.webp": [360, 640]}
    assert sizes_for(urls, dims) == [[360, 640], None, None]
    assert sizes_for(urls, None) == [None, None, None]


def test_blurred_urls_keep_their_sizes():
    urls = [
        "/static/thumbnails/7-t-000-aaaaaaaa.webp",
        "/static/thumbnails/odd-name.webp",
        "/static/thumbnails/7-t-001-bbbbbbbb.webp",
    ]
    blurred, sizes = blur_with_sizes(urls, [[1, 2], [3, 4], None])
    assert blurred == ["/static/blur/7-b-000.webp", "/static/blur/7-b-001.webp"]
    assert sizes == [[1, 2], None]
