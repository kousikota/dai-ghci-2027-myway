"""The demo's known photos: a copy of one is recognised, anything else is not."""

import io
import os
from pathlib import Path

from PIL import Image

from app.services.ingestion import clean_image
from app.services.photo_library import find_photo, known_photos
from tests.helpers import page_photo, write_photo_library

STARS = {"chapter_id": "ncert-fecu112", "title": "Stars", "text": "Stars shine.", "unsure": []}


def smaller_jpeg(image: bytes, quality: int = 60) -> bytes:
    """What a browser or a messaging app does to a picture: half the size, saved again."""
    with Image.open(io.BytesIO(image)) as picture:
        half = picture.resize((picture.width // 2, picture.height // 2))
        out = io.BytesIO()
        half.convert("RGB").save(out, format="JPEG", quality=quality)
    return out.getvalue()


def test_a_copy_of_a_known_photo_is_recognised(tmp_path: Path) -> None:
    write_photo_library(tmp_path, {"image": page_photo(1), **STARS})

    for copy in (
        page_photo(1),
        clean_image(page_photo(1), 10_000_000),
        smaller_jpeg(page_photo(1)),
        page_photo(1, image_format="WEBP"),
    ):
        found = find_photo(copy, tmp_path)

        assert found is not None
        assert (found.title, found.text, found.chapter_id) == (
            "Stars",
            "Stars shine.",
            "ncert-fecu112",
        )


def test_the_right_photo_is_chosen_among_several(tmp_path: Path) -> None:
    write_photo_library(
        tmp_path,
        {"image": page_photo(1), **STARS},
        {"image": page_photo(2), "title": "Farmer", "text": "A farmer.", "unsure": ["line 3"]},
    )

    found = find_photo(smaller_jpeg(page_photo(2)), tmp_path)

    assert found is not None
    assert (found.title, found.unsure, found.chapter_id) == ("Farmer", ("line 3",), None)


def test_another_picture_is_not_recognised(tmp_path: Path) -> None:
    write_photo_library(tmp_path, {"image": page_photo(1), **STARS})
    blank = io.BytesIO()
    Image.new("RGB", (600, 800), "white").save(blank, format="PNG")

    assert find_photo(page_photo(3), tmp_path) is None
    assert find_photo(blank.getvalue(), tmp_path) is None


def test_no_library_means_nothing_is_recognised(tmp_path: Path) -> None:
    assert known_photos(tmp_path / "missing") == ()
    assert find_photo(page_photo(1), tmp_path) is None


def test_a_damaged_library_or_a_missing_picture_is_skipped(tmp_path: Path) -> None:
    damaged = tmp_path / "damaged"
    damaged.mkdir()
    (damaged / "library.json").write_text("{not json", encoding="utf-8")
    assert known_photos(damaged) == ()

    partly = tmp_path / "partly"
    write_photo_library(
        partly,
        {"image": page_photo(1), **STARS},
        {"image": page_photo(2), "title": "Farmer", "text": "A farmer."},
        {"image": page_photo(4), "title": "No text"},
    )
    (partly / "page1.png").unlink()
    (partly / "page3.png").write_bytes(b"not a picture")

    assert [photo.title for photo in known_photos(partly)] == ["Farmer"]


def test_a_changed_library_is_read_again(tmp_path: Path) -> None:
    write_photo_library(tmp_path, {"image": page_photo(1), **STARS})
    assert find_photo(page_photo(2), tmp_path) is None

    write_photo_library(tmp_path, {"image": page_photo(2), "title": "Farmer", "text": "A farmer."})
    # Some file systems keep modification times only to the second.
    newer = (tmp_path / "library.json").stat().st_mtime + 5
    os.utime(tmp_path / "library.json", (newer, newer))

    found = find_photo(page_photo(2), tmp_path)
    assert found is not None
    assert found.title == "Farmer"
