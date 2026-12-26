"""DocumentIngestionService: checks an uploaded photo and stores a clean copy.

The browser compresses photos before upload (M5); the server still checks everything. The stored
copy is re-encoded as JPEG, which drops all metadata such as the camera's location.
"""

import io
import uuid
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_SIDE_PX = 2000
# Refuse images that would take huge memory to decode (a "decompression bomb").
MAX_PIXELS = 40_000_000


class InvalidImage(ValueError):
    pass


def clean_image(data: bytes, max_bytes: int) -> bytes:
    """Check the upload and return it as a metadata-free JPEG, at most MAX_SIDE_PX on a side."""
    if not data:
        raise InvalidImage("The file is empty.")
    if len(data) > max_bytes:
        raise InvalidImage(f"The photo is too large. The limit is {max_bytes // 1_000_000} MB.")
    try:
        with Image.open(io.BytesIO(data)) as probe:
            image_format = probe.format
            width, height = probe.size
            probe.verify()
        if image_format not in ALLOWED_FORMATS:
            raise InvalidImage("Upload a JPEG, PNG or WebP photo.")
        if width * height > MAX_PIXELS:
            raise InvalidImage("The photo has too many pixels. Take it again at a lower size.")
        with Image.open(io.BytesIO(data)) as original:
            # Phones store "turn this photo" as metadata; apply it before the metadata goes.
            image = ImageOps.exif_transpose(original)
            image.thumbnail((MAX_SIDE_PX, MAX_SIDE_PX))
            out = io.BytesIO()
            image.convert("RGB").save(out, format="JPEG", quality=85)
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise InvalidImage("This file is not a photo MyWay can read.") from error
    return out.getvalue()


def stored_image(name: str, files_dir: Path) -> Path | None:
    """The saved photo by its stored name, or None when it is missing."""
    uploads = (files_dir / "uploads").resolve()
    path = (uploads / name).resolve()
    if path.parent != uploads or not path.is_file():
        return None
    return path


def store_image(jpeg: bytes, files_dir: Path) -> str:
    """Save under a random name and return the name (never the uploaded file name)."""
    uploads = files_dir / "uploads"
    uploads.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.jpg"
    (uploads / name).write_bytes(jpeg)
    return name
