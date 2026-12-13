"""Blurred previews for guests (password login, no Patreon account).

Every thumbnail has a blurred twin in static/blur, named <post>-b-<ordinal>.webp. The name holds no part of the real
file's random suffix, so a guest who is given the blurred URL cannot work out the URL of the real thumbnail.
"""

import io
import re
from typing import List, Optional, Tuple

from PIL import Image, ImageFilter

BLUR_SIGMA = 17  # gaussian sigma on a 360 px wide thumbnail
BLUR_WIDTH = 180  # stored width; the browser scales it up
BLUR_QUALITY = 60

_THUMB_RE = re.compile(r"(?:^|/)(\d+)-t-(\d+)-[0-9a-f]{8}\.\w+$")
_LEGACY_RE = re.compile(r"(?:^|/)(\d+)-thumbnail-square\.\w+$")


def parse_thumb_name(name: str) -> Optional[Tuple[str, int]]:
    """(post id, ordinal) of a thumbnail file name or URL, or None if it isn't one of ours."""
    m = _THUMB_RE.search(name or "")
    if m:
        return m.group(1), int(m.group(2))
    m = _LEGACY_RE.search(name or "")
    if m:
        return m.group(1), 0
    return None


def blur_filename(post_id: str, ordinal: int) -> str:
    return f"{post_id}-b-{ordinal:03d}.webp"


def make_blur_webp(im: Image.Image) -> bytes:
    """Blurred WebP of a thumbnail (first frame of an animation)."""
    im = im.convert("RGB")
    w, h = im.size
    small = im.resize((BLUR_WIDTH, max(1, round(BLUR_WIDTH * h / w))), Image.LANCZOS)
    small = small.filter(ImageFilter.GaussianBlur(BLUR_SIGMA * BLUR_WIDTH / 360))
    out = io.BytesIO()
    small.save(out, "WEBP", quality=BLUR_QUALITY, method=4)
    return out.getvalue()


def blur_url(thumb_url: str) -> Optional[str]:
    """The blurred twin of a thumbnail URL (same host and prefix), or None if the name isn't recognised."""
    parsed = parse_thumb_name(thumb_url)
    if not parsed:
        return None
    base = thumb_url.rsplit("/", 2)[0] if thumb_url.count("/") >= 2 else ""
    return f"{base}/blur/{blur_filename(*parsed)}"


def blur_urls(thumb_urls: List[str]) -> List[str]:
    """Blurred URLs for a post's thumbnails, in the same order; unrecognised names are left out."""
    out = []
    for u in thumb_urls or []:
        b = blur_url(u)
        if b and b not in out:
            out.append(b)
    return out


def blur_with_sizes(thumb_urls: List[str], sizes: List[Optional[List[int]]]):
    """blur_urls plus the sizes that go with them (a blurred twin has its original's proportions)."""
    urls, out_sizes = [], []
    for u, size in zip(thumb_urls or [], sizes or []):
        b = blur_url(u)
        if b and b not in urls:
            urls.append(b)
            out_sizes.append(size)
    return urls, out_sizes
