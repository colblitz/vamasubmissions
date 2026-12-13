"""Pixel sizes of the thumbnails (posts.thumbnail_dims = {"<file name>": [width, height]}).

The post page lays its images out in rows by aspect ratio; with the sizes in the API response that works before
the images have loaded. The blurred twins have the same proportions, so guests get the same sizes.
"""

import os
from typing import Dict, List, Optional

from PIL import Image


def thumb_file_name(url: str) -> str:
    return (url or "").rsplit("/", 1)[-1]


def image_size(path: str) -> Optional[List[int]]:
    """[width, height] of an image file (only the header is read), or None if it can't be read."""
    try:
        with Image.open(path) as im:
            w, h = im.size
        return [w, h] if w > 0 and h > 0 else None
    except Exception:
        return None


def dims_for(urls: List[str], thumb_dir: str) -> Dict[str, List[int]]:
    """{file name: [w, h]} for the thumbnails of `urls` that exist in `thumb_dir`."""
    out = {}
    for u in urls:
        name = thumb_file_name(u)
        size = image_size(os.path.join(thumb_dir, name))
        if size:
            out[name] = size
    return out


def sizes_for(urls: List[str], dims: Optional[Dict[str, List[int]]]) -> List[Optional[List[int]]]:
    """The sizes of `urls`, in the same order; None where unknown."""
    dims = dims or {}
    return [dims.get(thumb_file_name(u)) for u in urls or []]
