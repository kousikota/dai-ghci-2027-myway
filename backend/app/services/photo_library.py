"""The demo's known photos: pages prepared ahead of time, recognised when a teacher uploads them.

The prototype runs no AI model, so it cannot read a photo. Instead the team's demo photos are
listed in `<demo_photos_dir>/library.json` with the text on the page and the library chapter the
page is from. An uploaded photo is compared with them by a fingerprint of how it looks, so a
resized or re-saved copy of the same picture is still recognised. A different photograph of the
same page is not: that needs a real text reader.

A page that is not from a library chapter (another publisher's book, a blackboard) can carry its
own prepared packs, one per language, as files in the same folder: "packs": {"en": "packs/x.json"}.

    {"photos": [{"file": "inbox/page.png", "chapter_id": "ncert-fecu112", "part": 1,
                 "title": "Stars and Constellations", "text": "...", "unsure": []}]}

The folder is never committed: it holds textbook pages and their text, which are copyright.
"""

import io
import json
import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import ValidationError

from app.schemas.pack import Language, Pack
from app.services.pack_library import DamagedPack

logger = logging.getLogger(__name__)

LIBRARY_FILE = "library.json"
# The fingerprint compares each of 16 x 16 points with its neighbour: 256 bits.
SIDE = 16
# How much brighter (of 255) a point must be than its neighbour to count.
MARGIN = 4
# Measured on the demo photos: resized, re-saved, brighter or darker copies differ in up to 11
# bits; a copy with its edges cropped in 26 or more; a different page in 48 or more.
MAX_DIFFERENT_BITS = 16


@dataclass(frozen=True)
class KnownPhoto:
    fingerprint: int
    title: str
    text: str
    unsure: tuple[str, ...]
    chapter_id: str | None
    # Which part of that chapter the page belongs to (a chapter can have several lessons).
    part: int = 1
    # The photo's own prepared packs, as (language, file inside the photos folder) pairs: for a
    # page that is not from a library chapter.
    packs: tuple[tuple[str, str], ...] = ()


def fingerprint(image: bytes) -> int:
    """A difference hash: whether each point is clearly brighter than the one to its right, on a
    small grey copy. Resizing, re-saving and mild compression change very few bits."""
    with Image.open(io.BytesIO(image)) as opened:
        # Through RGB first, as stored uploads are, so a transparent PNG gives the same grey.
        grey = ImageOps.exif_transpose(opened).convert("RGB").convert("L")
        small = grey.resize((SIDE + 1, SIDE), Image.Resampling.LANCZOS)
        pixels = small.tobytes()
    bits = 0
    for row in range(SIDE):
        start = row * (SIDE + 1)
        for column in range(SIDE):
            left, right = pixels[start + column], pixels[start + column + 1]
            # The margin keeps plain areas, such as white paper, from flipping on noise.
            bits = (bits << 1) | (left > right + MARGIN)
    return bits


def _read_library(photos_dir: Path) -> tuple[KnownPhoto, ...]:
    try:
        listed = json.loads((photos_dir / LIBRARY_FILE).read_text(encoding="utf-8"))["photos"]
    except FileNotFoundError:
        return ()
    except (OSError, ValueError, KeyError, TypeError):
        logger.warning("The demo photo library in %s could not be read.", photos_dir)
        return ()
    known = []
    for entry in listed:
        try:
            known.append(
                KnownPhoto(
                    fingerprint=fingerprint((photos_dir / entry["file"]).read_bytes()),
                    title=str(entry.get("title", "")).strip(),
                    text=str(entry["text"]),
                    unsure=tuple(str(part) for part in entry.get("unsure", [])),
                    chapter_id=entry.get("chapter_id") or None,
                    part=int(entry.get("part", 1)),
                    packs=tuple(
                        (str(language), str(name))
                        for language, name in (entry.get("packs") or {}).items()
                    ),
                )
            )
        except (OSError, KeyError, TypeError, ValueError, AttributeError, UnidentifiedImageError):
            logger.warning("A photo listed in the demo photo library could not be used.")
    return tuple(known)


@lru_cache(maxsize=4)
def _library(photos_dir: Path, changed: float) -> tuple[KnownPhoto, ...]:
    """Cached until library.json changes (`changed` is its modification time)."""
    return _read_library(photos_dir)


def known_photos(photos_dir: Path) -> tuple[KnownPhoto, ...]:
    try:
        changed = (photos_dir / LIBRARY_FILE).stat().st_mtime
    except OSError:
        return ()
    return _library(photos_dir, changed)


def find_photo(image: bytes, photos_dir: Path) -> KnownPhoto | None:
    """The known photo this upload is a copy of, or None."""
    known = known_photos(photos_dir)
    if not known:
        return None
    mine = fingerprint(image)
    closest = min(known, key=lambda photo: (photo.fingerprint ^ mine).bit_count())
    if (closest.fingerprint ^ mine).bit_count() > MAX_DIFFERENT_BITS:
        return None
    return closest


def photo_pack(photo: KnownPhoto, photos_dir: Path, language: Language) -> Pack | None:
    """The photo's own prepared pack in a language, or None if it has none."""
    name = dict(photo.packs).get(language)
    if name is None:
        return None
    folder = photos_dir.resolve()
    path = (folder / name).resolve()
    try:
        if folder not in path.parents:
            raise OSError("outside the photos folder")
        return Pack.model_validate_json(path.read_bytes())
    except (ValidationError, OSError) as error:
        raise DamagedPack(f"{Path(name).name} is not a valid pack") from error
