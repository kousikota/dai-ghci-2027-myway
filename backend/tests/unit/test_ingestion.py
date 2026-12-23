import io
from pathlib import Path

import pytest
from PIL import Image

from app.services.ingestion import MAX_SIDE_PX, InvalidImage, clean_image, store_image

LIMIT = 5_000_000


def make_image(fmt: str = "JPEG", size: tuple[int, int] = (64, 48), exif: bool = False) -> bytes:
    image = Image.new("RGB", size, "white")
    out = io.BytesIO()
    if exif:
        data = Image.Exif()
        data[0x010F] = "Test camera"  # Make
        image.save(out, format=fmt, exif=data)
    else:
        image.save(out, format=fmt)
    return out.getvalue()


@pytest.mark.parametrize("fmt", ["JPEG", "PNG", "WEBP"])
def test_photos_are_stored_as_jpeg(fmt: str) -> None:
    cleaned = clean_image(make_image(fmt), LIMIT)

    with Image.open(io.BytesIO(cleaned)) as image:
        assert image.format == "JPEG"
        assert image.size == (64, 48)


def test_metadata_such_as_the_camera_is_removed() -> None:
    cleaned = clean_image(make_image(exif=True), LIMIT)

    with Image.open(io.BytesIO(cleaned)) as image:
        assert dict(image.getexif()) == {}


def test_a_photo_taken_sideways_is_turned_upright() -> None:
    image = Image.new("RGB", (64, 48), "white")
    exif = Image.Exif()
    exif[0x0112] = 6  # Orientation: turn 90 degrees clockwise to view
    out = io.BytesIO()
    image.save(out, format="JPEG", exif=exif)

    cleaned = clean_image(out.getvalue(), LIMIT)

    with Image.open(io.BytesIO(cleaned)) as upright:
        assert upright.size == (48, 64)


def test_large_photos_are_scaled_down() -> None:
    cleaned = clean_image(make_image(size=(4000, 3000)), LIMIT)

    with Image.open(io.BytesIO(cleaned)) as image:
        assert max(image.size) == MAX_SIDE_PX


@pytest.mark.parametrize(
    ("data", "message"),
    [
        (b"", "empty"),
        (b"not an image at all", "not a photo"),
        (make_image("GIF"), "JPEG, PNG or WebP"),
        (make_image() + b"x" * LIMIT, "too large"),
    ],
)
def test_files_that_are_not_usable_photos_are_refused(data: bytes, message: str) -> None:
    with pytest.raises(InvalidImage, match=message):
        clean_image(data, LIMIT)


def test_stored_files_get_a_random_name(tmp_path: Path) -> None:
    name = store_image(b"jpeg bytes", tmp_path)

    assert name.endswith(".jpg") and len(name) == 36
    assert (tmp_path / "uploads" / name).read_bytes() == b"jpeg bytes"
