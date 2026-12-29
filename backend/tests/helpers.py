"""Small helpers shared by the API tests."""

import copy
import io
import json
import random
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[2]
EXAMPLE_SPEC = REPO_ROOT / ".claude" / "skills" / "myway" / "assets" / "example-spec.json"


def example_spec() -> dict[str, Any]:
    """A fresh copy of the skill's complete example pack, safe to change in a test."""
    return copy.deepcopy(json.loads(EXAMPLE_SPEC.read_text(encoding="utf-8")))


def sign_in_teacher(
    client: TestClient, email: str = "asha@school.test", password: str = "teacher-pass"
) -> None:
    response = client.post("/api/auth/teacher/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text


def sign_in_student(client: TestClient, username: str = "4A24", password: str = "kite17") -> None:
    response = client.post(
        "/api/auth/student/login", json={"username": username, "password": password}
    )
    assert response.status_code == 200, response.text


def page_photo(seed: int, size: tuple[int, int] = (600, 800), image_format: str = "PNG") -> bytes:
    """A made-up "page": blocks of grey in places that depend on the seed, so two seeds give
    pictures that look different and one seed always gives the same picture."""
    picture = Image.new("RGB", size, "white")
    draw = ImageDraw.Draw(picture)
    chooser = random.Random(seed)
    width, height = size
    for _ in range(40):
        left, top = chooser.randrange(width - 80), chooser.randrange(height - 60)
        shade = chooser.randrange(0, 200)
        draw.rectangle((left, top, left + 80, top + 60), fill=(shade, shade, shade))
    out = io.BytesIO()
    picture.save(out, format=image_format)
    return out.getvalue()


def write_photo_library(folder: Path, *photos: dict[str, Any]) -> None:
    """Save the demo's known photos: each entry has `image` (bytes) and the library's fields."""
    folder.mkdir(parents=True, exist_ok=True)
    listed = []
    for number, entry in enumerate(photos, 1):
        fields = dict(entry)
        name = f"page{number}.png"
        (folder / name).write_bytes(fields.pop("image"))
        listed.append({"file": name, **fields})
    (folder / "library.json").write_text(json.dumps({"photos": listed}), encoding="utf-8")
