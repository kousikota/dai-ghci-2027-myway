"""Small helpers shared by the API tests."""

import copy
import json
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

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
