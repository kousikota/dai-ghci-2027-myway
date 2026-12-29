"""The whole teacher-to-student journey through the API, with the fake provider."""

import io
import json
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session

from app.schemas.pack import Pack
from app.services.accounts import create_class, create_student, create_teacher
from app.storage.models import SchoolClass, Student, Teacher
from tests.helpers import (
    example_spec,
    page_photo,
    sign_in_student,
    sign_in_teacher,
    write_photo_library,
)

CHAPTER = "sk-4-maths-2"


def photo() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (120, 80), "white").save(out, format="PNG")
    return out.getvalue()


def create_lesson(client: TestClient, chapter_id: str = CHAPTER, language: str = "en") -> int:
    response = client.post(
        "/api/teacher/lessons/preset", json={"chapter_id": chapter_id, "language": language}
    )
    assert response.status_code == 201, response.text
    lesson_id: int = response.json()["id"]
    return lesson_id


def published_lesson(client: TestClient, class_id: int) -> int:
    lesson_id = create_lesson(client)
    for step in ("generate", "approve"):
        assert client.post(f"/api/teacher/lessons/{lesson_id}/{step}").status_code == 200
    response = client.post(f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_id})
    assert response.status_code == 200, response.text
    return lesson_id


@pytest.fixture
def other_teacher_class(db: Session) -> SchoolClass:
    other = create_teacher(db, "ravi@school.test", "teacher-pass", "Ravi (test)")
    return create_class(db, other, 6, "B")


@pytest.fixture
def student_6b(db: Session, other_teacher_class: SchoolClass) -> Student:
    return create_student(db, other_teacher_class, 3, "river58")


# --- chapter library ------------------------------------------------------------------------


def test_teachers_can_list_chapters_by_board_grade_and_subject(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)

    response = client.get(
        "/api/teacher/chapters", params={"board": "NCERT", "grade": 4, "subject": "evs"}
    )

    assert response.status_code == 200
    chapters = response.json()
    assert [c["number"] for c in chapters] == list(range(1, 11))
    assert {c["book"] for c in chapters} == {"Our Wondrous World"}
    assert {c["subject_name"] for c in chapters} == {"The World Around Us"}
    assert not any(c["placeholder"] or c["text_available"] for c in chapters)
    assert "text" not in chapters[0]


def test_samacheer_kalvi_placeholders_are_listed_and_ready(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)

    chapters = client.get(
        "/api/teacher/chapters",
        params={"board": "Samacheer Kalvi", "grade": 5, "subject": "social"},
    ).json()

    assert len(chapters) == 3
    assert all(c["placeholder"] and c["text_available"] for c in chapters)


def test_an_unknown_board_or_grade_is_refused(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)

    assert client.get("/api/teacher/chapters", params={"board": "CBSE"}).status_code == 422
    assert client.get("/api/teacher/chapters", params={"grade": 9}).status_code == 422


def test_an_ncert_chapter_needs_its_text_downloaded(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    sign_in_teacher(client)

    missing = client.post(
        "/api/teacher/lessons/preset", json={"chapter_id": "ncert-cemm101", "language": "en"}
    )
    assert missing.status_code == 409
    assert "npm run textbooks" in missing.json()["detail"]

    text_file = tmp_path / "textbooks" / "ncert" / "text" / "cemm101.txt"
    text_file.parent.mkdir(parents=True)
    text_file.write_text("Asha and Ravi took the goats out. They made a mark for each goat.")

    lesson = client.post(
        "/api/teacher/lessons/preset", json={"chapter_id": "ncert-cemm101", "language": "en"}
    ).json()
    assert lesson["source_text"].startswith("Asha and Ravi")
    assert lesson["subject_name"] == "Mathematics"
    chapters = client.get("/api/teacher/chapters", params={"board": "NCERT", "grade": 3}).json()
    assert next(c for c in chapters if c["id"] == "ncert-cemm101")["text_available"]


# --- ready-made packs -----------------------------------------------------------------------


def test_a_chapter_with_a_ready_made_pack_uses_it(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    sign_in_teacher(client)
    stored = example_spec()
    stored["meta"]["title"] = "Made ahead of time"
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    (packs_dir / f"{CHAPTER}.ta.json").write_text(json.dumps(stored), encoding="utf-8")

    chapters = client.get(
        "/api/teacher/chapters", params={"board": "Samacheer Kalvi", "grade": 4}
    ).json()
    assert next(c for c in chapters if c["id"] == CHAPTER)["ready_made"] == ["ta"]

    lesson_id = create_lesson(client, language="ta")
    lesson = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()

    assert lesson["status"] == "generated"
    assert lesson["generated_by"] == "ready-made"
    assert lesson["pack"]["meta"]["title"] == "Made ahead of time"
    assert Pack.model_validate(lesson["pack"]).tiers == Pack.model_validate(stored).tiers
    assert lesson["report"]["errors"] == []

    # The same chapter in English has no ready-made pack, so the fake provider writes one.
    english = client.post(f"/api/teacher/lessons/{create_lesson(client)}/generate").json()
    assert english["generated_by"] == "fake"


def test_a_lesson_teaches_one_part_of_a_chapter_and_is_named_for_it(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    sign_in_teacher(client)
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    for name, part, covers in (
        (f"{CHAPTER}.en.json", "Halves", "Cutting a whole into two equal parts."),
        (f"{CHAPTER}.2.en.json", "Quarters", "Four equal parts."),
    ):
        stored = example_spec()
        stored["meta"].update(part=part, covers=covers, title=f"Fractions: {part}")
        (packs_dir / name).write_text(json.dumps(stored), encoding="utf-8")

    chapters = client.get(
        "/api/teacher/chapters", params={"board": "Samacheer Kalvi", "grade": 4}
    ).json()
    chapter = next(c for c in chapters if c["id"] == CHAPTER)
    assert chapter["parts"] == [
        {
            "part": 1,
            "name": "Halves",
            "covers": "Cutting a whole into two equal parts.",
            "languages": ["en"],
        },
        {"part": 2, "name": "Quarters", "covers": "Four equal parts.", "languages": ["en"]},
    ]
    assert chapter["ready_made"] == ["en"]
    assert next(c for c in chapters if c["id"] != CHAPTER)["parts"] == []

    def start(**body: object) -> Any:
        return client.post("/api/teacher/lessons/preset", json={"chapter_id": CHAPTER, **body})

    first, second = start().json(), start(part=2).json()
    assert first["title"] == f"{chapter['title']}: Halves"
    assert (second["title"], second["chapter_part"]) == (f"{chapter['title']}: Quarters", 2)
    made = client.post(f"/api/teacher/lessons/{second['id']}/generate").json()
    assert made["pack"]["meta"]["title"] == "Fractions: Quarters"
    assert made["generated_by"] == "ready-made"

    # A part that has no pack does not exist; nor does a part number out of range.
    assert start(part=3).status_code == 404
    assert start(part=10).status_code == 422


def test_students_see_a_tamil_lesson_under_its_own_names(
    client: TestClient, class_4a: SchoolClass, student: Student, tmp_path: Path
) -> None:
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    for language, title, chapter_name in (
        ("ta", "இரட்டிப்பு மாயம்", "சம குழுக்கள்"),
        ("hi", "दुगुने का जादू", None),  # no chapter name of its own
        ("en", "The Doubling Magic", "Not used for English"),
    ):
        stored = example_spec()
        stored["meta"].update(title=title, language=language, part="The doubling magic")
        if chapter_name:
            stored["meta"]["chapter"] = chapter_name
        (packs_dir / f"{CHAPTER}.{language}.json").write_text(json.dumps(stored), encoding="utf-8")
    sign_in_teacher(client)
    made = {}
    for language in ("ta", "hi", "en"):
        lesson_id = create_lesson(client, language=language)
        client.post(f"/api/teacher/lessons/{lesson_id}/generate")
        shared = client.post(
            f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_4a.id}
        ).json()
        made[language] = shared
    english_chapter = made["en"]["title"].removesuffix(": The doubling magic")
    # The teacher's list keeps the library's English names, whatever the lesson's language.
    assert made["ta"]["title"] == f"{english_chapter}: The doubling magic"
    client.post("/api/auth/logout")

    sign_in_student(client)
    topics = {t["language"]: t for t in client.get("/api/student/topics").json()}

    assert (topics["ta"]["title"], topics["ta"]["chapter"]) == ("இரட்டிப்பு மாயம்", "சம குழுக்கள்")
    assert (topics["hi"]["title"], topics["hi"]["chapter"]) == ("दुगुने का जादू", english_chapter)
    assert topics["en"]["title"] == f"{english_chapter}: The doubling magic"
    assert topics["en"]["chapter"] == english_chapter
    topic = client.get(f"/api/student/topics/{made['ta']['id']}").json()
    assert topic["title"] == "இரட்டிப்பு மாயம்"


def test_a_photo_is_linked_to_a_part_of_its_chapter(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    sign_in_teacher(client)
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    stored = example_spec()
    stored["meta"]["title"] = "The second part"
    (packs_dir / f"{CHAPTER}.2.ta.json").write_text(json.dumps(stored), encoding="utf-8")
    lesson = photo_lesson(client)

    def link(**fields: object) -> Any:
        body = {"title": "Page 12", "source_text": "Text.", "chapter_id": CHAPTER, **fields}
        return client.patch(f"/api/teacher/lessons/{lesson['id']}", json=body).json()

    assert link()["chapter_part"] == 1
    linked = link(chapter_part=2)
    assert (linked["chapter_id"], linked["chapter_part"]) == (CHAPTER, 2)
    made = client.post(f"/api/teacher/lessons/{lesson['id']}/generate").json()
    assert made["pack"]["meta"]["title"] == "The second part"
    # Unlinked, the part goes too.
    assert link(chapter_id=None, chapter_part=2)["chapter_part"] == 1


def test_a_known_photo_that_is_not_from_a_chapter_has_its_own_pack(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    photos = tmp_path / "demo_photos"
    write_photo_library(
        photos,
        {
            "image": page_photo(1),
            "title": "Decimals",
            "text": "Tenths.",
            "packs": {"en": "packs/decimals.en.json", "ta": "../outside.json"},
        },
        {"image": page_photo(2), "title": "Board", "text": "Notes."},
    )
    stored = example_spec()
    stored["meta"]["title"] = "Made for this photo"
    (photos / "packs").mkdir()
    (photos / "packs" / "decimals.en.json").write_text(json.dumps(stored), encoding="utf-8")
    (tmp_path / "outside.json").write_text(json.dumps(stored), encoding="utf-8")
    sign_in_teacher(client)

    def make(image: bytes, language: str = "en") -> Any:
        lesson = upload(client, image, language=language)
        assert lesson["chapter_id"] is None
        return client.post(f"/api/teacher/lessons/{lesson['id']}/generate")

    made = make(page_photo(1)).json()
    assert made["generated_by"] == "ready-made"
    assert made["pack"]["meta"]["title"] == "Made for this photo"
    assert made["report"]["errors"] == []

    # A known photo with no pack of its own, and any other photo, get the provider's pack.
    assert make(page_photo(2)).json()["generated_by"] == "fake"
    assert make(page_photo(3)).json()["generated_by"] == "fake"
    # A pack may only come from inside the photos folder.
    outside = make(page_photo(1), language="ta")
    assert outside.status_code == 409
    assert "could not be read" in outside.json()["detail"]
    # A language the photo has no pack in falls back to the provider.
    assert make(page_photo(1), language="hi").json()["generated_by"] == "fake"


def test_a_known_photo_can_belong_to_a_part_of_its_chapter(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    write_photo_library(
        tmp_path / "demo_photos",
        {"image": page_photo(1), "chapter_id": CHAPTER, "part": 3, "title": "T", "text": "Text."},
    )
    sign_in_teacher(client)

    lesson = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", page_photo(1), "image/png")},
        data={"board": "NCERT", "grade": "6", "subject": "science", "language": "en"},
    ).json()

    assert (lesson["chapter_id"], lesson["chapter_part"]) == (CHAPTER, 3)


def test_a_damaged_ready_made_pack_is_reported(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    sign_in_teacher(client)
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    (packs_dir / f"{CHAPTER}.en.json").write_text("{ not a pack", encoding="utf-8")

    response = client.post(f"/api/teacher/lessons/{create_lesson(client)}/generate")

    assert response.status_code == 409
    assert "could not be read" in response.json()["detail"]


# --- the whole journey ----------------------------------------------------------------------


def test_the_whole_journey_from_preset_chapter_to_results(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)

    # Create from a preset chapter: a draft with the chapter text and no pack yet.
    lesson = client.post(
        "/api/teacher/lessons/preset", json={"chapter_id": CHAPTER, "language": "ta"}
    ).json()
    assert lesson["status"] == "draft"
    assert lesson["source"] == "preset"
    assert lesson["language"] == "ta"
    assert lesson["source_text"].startswith("Division means sharing equally")
    assert lesson["pack"] is None
    lesson_id = lesson["id"]

    # Generate: a validated draft pack, timed.
    lesson = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()
    assert lesson["status"] == "generated"
    assert lesson["generated_by"] == "fake"
    assert lesson["generation_ms"] is not None
    assert lesson["report"]["errors"] == []
    assert set(lesson["pack"]["tiers"]) == {"curiosity", "scaffolded", "accessible"}

    # Edit: change one sentence and save the whole pack.
    pack = lesson["pack"]
    pack["tiers"]["scaffolded"]["think"] = ["Which is bigger, a half or a quarter of a roti?"]
    lesson = client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack).json()
    assert lesson["pack"]["tiers"]["scaffolded"]["think"][0].startswith("Which is bigger")

    # Approve, then publish to class 4A.
    lesson = client.post(f"/api/teacher/lessons/{lesson_id}/approve").json()
    assert lesson["status"] == "approved"
    assert lesson["approved_at"] is not None
    lesson = client.post(
        f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_4a.id}
    ).json()
    assert lesson["status"] == "published"
    assert [p["label"] for p in lesson["published_to"]] == ["4A"]

    # The student sees the topic, opens it and answers both slips.
    client.post("/api/auth/logout")
    sign_in_student(client)
    topics = client.get("/api/student/topics").json()
    assert [t["id"] for t in topics] == [lesson_id]
    assert topics[0]["answered"] == []
    assert (topics[0]["chapter"], topics[0]["chapter_part"]) == (lesson["title"], 1)

    topic = client.get(f"/api/student/topics/{lesson_id}").json()
    assert [v["name"] for v in topic["versions"]] == [
        "Explore more",
        "Step by step",
        "Read and listen",
    ]
    slip_a = [q["options"][0] for q in topic["exit_ticket"]["a"]]
    response = client.post(
        f"/api/student/topics/{lesson_id}/exit-tickets/a",
        json={"answers": slip_a, "feeling": "hard"},
    )
    assert response.status_code == 201
    response = client.post(
        f"/api/student/topics/{lesson_id}/exit-tickets/b", json={"answers": ["No", "No"]}
    )
    assert response.status_code == 201
    assert client.get("/api/student/topics").json()[0]["answered"] == ["a", "b"]

    # The teacher sees the results by username.
    client.post("/api/auth/logout")
    sign_in_teacher(client)
    results = client.get(f"/api/teacher/lessons/{lesson_id}/results").json()
    [class_results] = results["classes"]
    assert class_results["label"] == "4A"
    [row] = class_results["students"]
    assert row["username"] == "4A24"
    assert row["slip_a"]["answers"] == slip_a
    assert row["slip_a"]["total"] == 2
    assert row["slip_b"]["correct"] == 0
    # The face the child chose comes with the slip; choosing one is optional.
    assert row["slip_a"]["feeling"] == "hard"
    assert row["slip_b"]["feeling"] is None


def test_a_lesson_from_a_photo_returns_the_text_read_from_it(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)

    response = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", photo(), "image/png")},
        data={
            "board": "Samacheer Kalvi",
            "grade": "5",
            "subject": "science",
            "language": "en",
            "title": "Plants",
        },
    )

    assert response.status_code == 201, response.text
    lesson = response.json()
    assert lesson["source"] == "image"
    assert lesson["has_image"] is True
    assert lesson["source_text"]
    assert lesson["source_unsure"]  # the fake reader always flags one part

    # The teacher corrects the text, then generates; the unreadable part is on "please check".
    lesson = client.patch(
        f"/api/teacher/lessons/{lesson['id']}",
        json={"title": "Plants need water", "source_text": "Plants need water to grow."},
    ).json()
    assert lesson["source_text"] == "Plants need water to grow."
    lesson = client.post(f"/api/teacher/lessons/{lesson['id']}/generate").json()
    kinds = [item["kind"] for item in lesson["report"]["please_check"]]
    assert "unsure" in kinds


def test_the_demo_refuses_a_chapter_without_prepared_content_and_keeps_no_draft(
    app: FastAPI, client: TestClient, teacher: Teacher
) -> None:
    app.state.settings = app.state.settings.model_copy(update={"ready_made_only": True})
    sign_in_teacher(client)

    response = client.post(
        "/api/teacher/lessons/preset", json={"chapter_id": CHAPTER, "language": "ta"}
    )

    assert response.status_code == 409
    assert "no content prepared for this chapter in Tamil" in response.json()["detail"]
    assert client.get("/api/teacher/lessons").json() == []


def test_the_teacher_sees_the_photo_a_lesson_came_from(
    client: TestClient, db: Session, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    lesson = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", photo(), "image/png")},
        data={"board": "NCERT", "grade": "4", "subject": "maths"},
    ).json()

    response = client.get(f"/api/teacher/lessons/{lesson['id']}/image")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/jpeg"
    assert response.content.startswith(b"\xff\xd8")  # stored as JPEG

    chapter_lesson = create_lesson(client)
    assert client.get(f"/api/teacher/lessons/{chapter_lesson}/image").status_code == 404

    other = create_teacher(db, "ravi@school.test", "other-pass", "Ravi (test)")
    assert other.id != teacher.id
    client.cookies.clear()
    sign_in_teacher(client, "ravi@school.test", "other-pass")
    assert client.get(f"/api/teacher/lessons/{lesson['id']}/image").status_code == 404


def test_a_photo_without_prepared_content_says_so_in_the_demo(
    app: FastAPI, client: TestClient, teacher: Teacher
) -> None:
    app.state.settings = app.state.settings.model_copy(update={"ready_made_only": True})
    sign_in_teacher(client)
    lesson = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", photo(), "image/png")},
        data={"board": "NCERT", "grade": "4", "subject": "maths"},
    ).json()

    response = client.post(f"/api/teacher/lessons/{lesson['id']}/generate")

    assert response.status_code == 409
    assert "prepared ahead of time" in response.json()["detail"]


def photo_lesson(client: TestClient, **fields: str) -> dict[str, Any]:
    data = {"board": "Samacheer Kalvi", "grade": "4", "subject": "maths", "language": "ta"}
    response = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", photo(), "image/png")},
        data={**data, **fields},
    )
    assert response.status_code == 201, response.text
    lesson: dict[str, Any] = response.json()
    return lesson


def test_a_photo_of_a_prepared_chapter_uses_that_chapters_pack(
    app: FastAPI, client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    app.state.settings = app.state.settings.model_copy(update={"ready_made_only": True})
    stored = example_spec()
    stored["meta"]["title"] = "Made ahead of time"
    packs_dir = tmp_path / "packs"
    packs_dir.mkdir()
    (packs_dir / f"{CHAPTER}.ta.json").write_text(json.dumps(stored), encoding="utf-8")
    sign_in_teacher(client)
    lesson = photo_lesson(client)

    # Not linked yet: the demo explains what to do.
    refused = client.post(f"/api/teacher/lessons/{lesson['id']}/generate")
    assert refused.status_code == 409
    assert "choose that chapter" in refused.json()["detail"]

    linked = client.patch(
        f"/api/teacher/lessons/{lesson['id']}",
        json={"title": "Page 12", "source_text": lesson["source_text"], "chapter_id": CHAPTER},
    ).json()
    assert linked["chapter_id"] == CHAPTER
    assert linked["source"] == "image"

    made = client.post(f"/api/teacher/lessons/{lesson['id']}/generate").json()
    assert made["generated_by"] == "ready-made"
    assert made["pack"]["meta"]["title"] == "Made ahead of time"

    # Saving without chapter_id keeps the link; null removes it.
    lesson_id = lesson["id"]
    kept = client.patch(
        f"/api/teacher/lessons/{lesson_id}", json={"title": "Page 12", "source_text": "Text."}
    ).json()
    assert kept["chapter_id"] == CHAPTER
    removed = client.patch(
        f"/api/teacher/lessons/{lesson_id}",
        json={"title": "Page 12", "source_text": "Text.", "chapter_id": None},
    ).json()
    assert removed["chapter_id"] is None


def test_a_photo_is_linked_only_to_a_chapter_of_its_board_class_and_subject(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    lesson = photo_lesson(client, grade="5")

    def link(lesson_id: int, chapter_id: str) -> Any:
        return client.patch(
            f"/api/teacher/lessons/{lesson_id}",
            json={"title": "Page", "source_text": "Text.", "chapter_id": chapter_id},
        )

    assert link(lesson["id"], CHAPTER).status_code == 422  # a class 4 chapter
    assert link(lesson["id"], "no-such-chapter").status_code == 404
    assert link(create_lesson(client), "sk-4-maths-1").status_code == 409  # not a photo lesson


def upload(client: TestClient, image: bytes, **fields: str) -> dict[str, Any]:
    data = {"board": "NCERT", "grade": "6", "subject": "science", "language": "en"}
    response = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("page.png", image, "image/png")},
        data={**data, **fields},
    )
    assert response.status_code == 201, response.text
    lesson: dict[str, Any] = response.json()
    return lesson


def test_a_known_photo_brings_its_text_and_its_chapter(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    write_photo_library(
        tmp_path / "demo_photos",
        {
            "image": page_photo(1),
            "chapter_id": CHAPTER,
            "title": "Sharing equally",
            "text": "Four friends share eight rotis.",
            "unsure": [],
        },
    )
    sign_in_teacher(client)

    # The form says NCERT class 6 science; the page is known to be from a class 4 maths chapter.
    lesson = upload(client, page_photo(1, image_format="WEBP"))

    assert lesson["chapter_id"] == CHAPTER
    assert (lesson["board"], lesson["grade"], lesson["subject"]) == ("Samacheer Kalvi", 4, "maths")
    assert lesson["title"] == "Sharing equally"
    assert lesson["source_text"] == "Four friends share eight rotis."
    assert lesson["source_unsure"] == []
    assert lesson["status"] == "draft"

    # A title typed on the form is kept.
    assert upload(client, page_photo(1), title="My page")["title"] == "My page"


def test_a_known_photo_with_no_chapter_keeps_the_class_chosen_on_the_form(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    write_photo_library(
        tmp_path / "demo_photos",
        {"image": page_photo(1), "title": "Board notes", "text": "Notes.", "unsure": ["line 2"]},
        {"image": page_photo(2), "chapter_id": "no-such-chapter", "title": "Lost", "text": "Text."},
    )
    sign_in_teacher(client)

    for image, title in ((page_photo(1), "Board notes"), (page_photo(2), "Lost")):
        lesson = upload(client, image)

        assert lesson["chapter_id"] is None
        assert (lesson["board"], lesson["grade"], lesson["subject"]) == ("NCERT", 6, "science")
        assert lesson["title"] == title
    assert upload(client, page_photo(1))["source_unsure"] == ["line 2"]


def test_a_photo_that_is_not_known_is_read_by_the_reader(
    client: TestClient, teacher: Teacher, tmp_path: Path
) -> None:
    write_photo_library(
        tmp_path / "demo_photos", {"image": page_photo(1), "title": "Known", "text": "Known text."}
    )
    sign_in_teacher(client)

    lesson = upload(client, page_photo(3))

    assert lesson["title"] == "Untitled lesson"
    assert lesson["source_text"] != "Known text."
    assert lesson["source_unsure"]  # the fake reader always flags one part


def test_a_file_that_is_not_a_photo_is_refused(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)

    response = client.post(
        "/api/teacher/lessons/image",
        files={"image": ("notes.txt", b"just text", "text/plain")},
        data={"board": "NCERT", "grade": "4", "subject": "maths"},
    )

    assert response.status_code == 422
    assert "not a photo" in response.json()["detail"]


def test_teachers_list_their_lessons_newest_first(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)
    first = create_lesson(client)
    second = create_lesson(client, "sk-6-social-1")

    lessons = client.get("/api/teacher/lessons").json()

    assert [lesson["id"] for lesson in lessons] == [second, first]
    assert lessons[0]["subject_name"] == "Social Science"


# --- order of steps -------------------------------------------------------------------------


def test_publishing_needs_content_and_approves_the_lesson(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    publish = {"class_id": class_4a.id}

    assert client.post(f"/api/teacher/lessons/{lesson_id}/approve").status_code == 409
    refused = client.post(f"/api/teacher/lessons/{lesson_id}/publish", json=publish)
    assert refused.status_code == 409
    assert "Make the lesson's content" in refused.json()["detail"]

    client.post(f"/api/teacher/lessons/{lesson_id}/generate")
    lesson = client.post(f"/api/teacher/lessons/{lesson_id}/publish", json=publish).json()

    assert lesson["status"] == "published"
    assert lesson["approved_at"] is not None
    assert [p["label"] for p in lesson["published_to"]] == ["4A"]


def test_a_pack_with_errors_cannot_be_published(client: TestClient, class_4a: SchoolClass) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    pack = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()["pack"]
    del pack["tiers"]["accessible"]["think"]
    client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack)

    response = client.post(
        f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_4a.id}
    )

    assert response.status_code == 422
    assert client.get(f"/api/teacher/lessons/{lesson_id}").json()["published_to"] == []


def test_editing_an_approved_lesson_needs_approval_again(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    pack = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()["pack"]
    client.post(f"/api/teacher/lessons/{lesson_id}/approve")

    lesson = client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack).json()

    assert lesson["status"] == "generated"
    assert lesson["approved_at"] is None


def test_a_pack_with_errors_is_saved_but_cannot_be_approved(
    client: TestClient, teacher: Teacher
) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    pack = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()["pack"]
    del pack["tiers"]["accessible"]["think"]

    saved = client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack)
    approve = client.post(f"/api/teacher/lessons/{lesson_id}/approve")

    assert saved.status_code == 200
    assert [e["rule"] for e in saved.json()["report"]["errors"]] == ["same_sections"]
    assert approve.status_code == 422
    assert "different sections" in approve.json()["detail"]


def test_a_pack_with_a_wrong_shape_is_refused(client: TestClient, teacher: Teacher) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    pack = client.post(f"/api/teacher/lessons/{lesson_id}/generate").json()["pack"]
    pack["meta"]["language"] = "fr"

    assert client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack).status_code == 422


def test_a_published_lesson_cannot_be_edited_or_regenerated(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    pack = client.get(f"/api/teacher/lessons/{lesson_id}").json()["pack"]

    assert client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack).status_code == 409
    assert client.post(f"/api/teacher/lessons/{lesson_id}/generate").status_code == 409
    source = {"title": "New", "source_text": "New text."}
    assert client.patch(f"/api/teacher/lessons/{lesson_id}", json=source).status_code == 409


def test_publishing_twice_to_the_same_class_is_harmless(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)

    lesson = client.post(
        f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_4a.id}
    ).json()

    assert [p["label"] for p in lesson["published_to"]] == ["4A"]


def test_a_lesson_goes_only_to_sections_of_its_own_class_number(
    client: TestClient, db: Session, teacher: Teacher, class_4a: SchoolClass
) -> None:
    class_4b = create_class(db, teacher, 4, "B")
    class_6b = create_class(db, teacher, 6, "B")
    sign_in_teacher(client)
    lesson_id = create_lesson(client)  # a class 4 chapter
    client.post(f"/api/teacher/lessons/{lesson_id}/generate")

    refused = client.post(
        f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_6b.id}
    )
    assert refused.status_code == 422
    assert refused.json()["detail"] == (
        "This lesson is for Class 4, so it cannot be shared with class 6B."
    )

    for school_class in (class_4a, class_4b):
        shared = client.post(
            f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": school_class.id}
        )
        assert shared.status_code == 200
    assert [p["label"] for p in shared.json()["published_to"]] == ["4A", "4B"]


def test_stopping_sharing_hides_the_lesson_and_keeps_the_answers(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    client.post("/api/auth/logout")
    sign_in_student(client)
    topic = client.get(f"/api/student/topics/{lesson_id}").json()
    slip_a = [q["options"][0] for q in topic["exit_ticket"]["a"]]
    client.post(f"/api/student/topics/{lesson_id}/exit-tickets/a", json={"answers": slip_a})
    client.post("/api/auth/logout")

    sign_in_teacher(client)
    lesson = client.delete(f"/api/teacher/lessons/{lesson_id}/publish/{class_4a.id}").json()
    assert lesson["published_to"] == []
    assert lesson["status"] == "approved"
    assert client.get(f"/api/teacher/lessons/{lesson_id}/results").json()["classes"] == []
    client.post("/api/auth/logout")

    sign_in_student(client)
    assert client.get("/api/student/topics").json() == []
    assert client.get(f"/api/student/topics/{lesson_id}").status_code == 404
    client.post("/api/auth/logout")

    # Shared again: the student's earlier answers are still there.
    sign_in_teacher(client)
    client.post(f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": class_4a.id})
    results = client.get(f"/api/teacher/lessons/{lesson_id}/results").json()
    assert results["classes"][0]["students"][0]["slip_a"]["answers"] == slip_a
    client.post("/api/auth/logout")
    sign_in_student(client)
    assert client.get("/api/student/topics").json()[0]["answered"] == ["a"]


def test_a_lesson_no_longer_shared_can_be_changed_again(
    client: TestClient, class_4a: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    pack = client.get(f"/api/teacher/lessons/{lesson_id}").json()["pack"]
    client.delete(f"/api/teacher/lessons/{lesson_id}/publish/{class_4a.id}")

    lesson = client.put(f"/api/teacher/lessons/{lesson_id}/pack", json=pack).json()

    assert lesson["status"] == "generated"


def test_stopping_sharing_needs_a_class_the_lesson_is_shared_with(
    client: TestClient, class_4a: SchoolClass, other_teacher_class: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)

    others = client.delete(f"/api/teacher/lessons/{lesson_id}/publish/{other_teacher_class.id}")
    assert others.status_code == 404
    assert client.delete(f"/api/teacher/lessons/{lesson_id}/publish/999").status_code == 404
    client.delete(f"/api/teacher/lessons/{lesson_id}/publish/{class_4a.id}")
    again = client.delete(f"/api/teacher/lessons/{lesson_id}/publish/{class_4a.id}")
    assert again.status_code == 404
    assert "not shared with class 4A" in again.json()["detail"]


# --- access control -------------------------------------------------------------------------


def test_a_teacher_cannot_see_or_change_another_teachers_lesson(
    client: TestClient, teacher: Teacher, other_teacher_class: SchoolClass
) -> None:
    sign_in_teacher(client, "ravi@school.test")
    others_lesson = create_lesson(client)
    client.post("/api/auth/logout")
    sign_in_teacher(client)

    assert client.get(f"/api/teacher/lessons/{others_lesson}").status_code == 404
    assert client.post(f"/api/teacher/lessons/{others_lesson}/generate").status_code == 404
    assert client.get(f"/api/teacher/lessons/{others_lesson}/results").status_code == 404
    assert client.get("/api/teacher/lessons").json() == []


def test_a_teacher_cannot_publish_to_another_teachers_class(
    client: TestClient, teacher: Teacher, other_teacher_class: SchoolClass
) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    client.post(f"/api/teacher/lessons/{lesson_id}/generate")
    client.post(f"/api/teacher/lessons/{lesson_id}/approve")

    response = client.post(
        f"/api/teacher/lessons/{lesson_id}/publish", json={"class_id": other_teacher_class.id}
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/teacher/chapters"),
        ("GET", "/api/teacher/lessons"),
        ("POST", "/api/teacher/lessons/1/approve"),
        ("POST", "/api/teacher/lessons/1/publish"),
        ("DELETE", "/api/teacher/lessons/1/publish/1"),
        ("GET", "/api/teacher/lessons/1/results"),
    ],
)
def test_students_cannot_use_teacher_endpoints(
    client: TestClient, student: Student, method: str, path: str
) -> None:
    sign_in_student(client)

    assert client.request(method, path, json={"class_id": 1}).status_code == 403


def test_signed_out_visitors_get_nothing(client: TestClient) -> None:
    assert client.get("/api/teacher/chapters").status_code == 401
    assert client.get("/api/student/topics").status_code == 401


def test_a_student_sees_only_topics_published_to_their_own_class(
    client: TestClient, class_4a: SchoolClass, student: Student, student_6b: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    client.post("/api/auth/logout")

    sign_in_student(client, "6B3", "river58")

    assert client.get("/api/student/topics").json() == []
    assert client.get(f"/api/student/topics/{lesson_id}").status_code == 404
    answer = client.post(
        f"/api/student/topics/{lesson_id}/exit-tickets/a", json={"answers": ["x", "y"]}
    )
    assert answer.status_code == 404


def test_an_unpublished_lesson_is_invisible_to_students(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = create_lesson(client)
    client.post(f"/api/teacher/lessons/{lesson_id}/generate")
    client.post(f"/api/teacher/lessons/{lesson_id}/approve")
    client.post("/api/auth/logout")

    sign_in_student(client)

    assert client.get(f"/api/student/topics/{lesson_id}").status_code == 404


def _keys(node: Any) -> set[str]:
    if isinstance(node, dict):
        return set(node) | {k for value in node.values() for k in _keys(value)}
    if isinstance(node, list):
        return {k for item in node for k in _keys(item)}
    return set()


def test_students_never_receive_answers_teacher_notes_or_pathway_names(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    client.post("/api/auth/logout")
    sign_in_student(client)

    topic = client.get(f"/api/student/topics/{lesson_id}").json()

    assert not _keys(topic) & {"answer", "explanation", "teacher", "symbols", "tiers"}
    text = json.dumps(topic).lower()
    for hidden in ("curiosity", "scaffolded", "accessible", "fake provider"):
        assert hidden not in text
    # Each version is complete on its own: its summary, its audio and, where given, hints.
    for version in topic["versions"]:
        assert version["content"]["summary"]
        assert version["content"]["audio"]
    step = next(v for v in topic["versions"] if v["key"] == "step_by_step")
    assert all(question["hints"] for question in step["content"]["try_it"])


def test_exit_ticket_answers_are_checked_and_saved_once(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    client.post("/api/auth/logout")
    sign_in_student(client)
    url = f"/api/student/topics/{lesson_id}/exit-tickets"

    assert client.post(f"{url}/a", json={"answers": ["only one"]}).status_code == 422
    assert client.post(f"{url}/c", json={"answers": ["x", "y"]}).status_code == 422
    assert client.post(f"{url}/a", json={"answers": ["x", "y"]}).status_code == 201
    assert client.post(f"{url}/a", json={"answers": ["x", "y"]}).status_code == 409


def test_results_show_names_only_with_consent(
    client: TestClient, db: Session, class_4a: SchoolClass, student: Student
) -> None:
    create_student(db, class_4a, 7, "mango42", display_name="Meena (test)", name_consent=True)
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)

    rows = client.get(f"/api/teacher/lessons/{lesson_id}/results").json()["classes"][0]["students"]

    assert [(r["username"], r["display_name"]) for r in rows] == [
        ("4A7", "Meena (test)"),
        ("4A24", None),
    ]
    assert all(r["slip_a"] is None and r["slip_b"] is None for r in rows)


def test_a_face_that_is_not_one_of_the_three_is_refused(
    client: TestClient, class_4a: SchoolClass, student: Student
) -> None:
    sign_in_teacher(client)
    lesson_id = published_lesson(client, class_4a.id)
    client.post("/api/auth/logout")
    sign_in_student(client)

    response = client.post(
        f"/api/student/topics/{lesson_id}/exit-tickets/a",
        json={"answers": ["x", "y"], "feeling": "angry"},
    )

    assert response.status_code == 422
    assert client.get("/api/student/topics").json()[0]["answered"] == []
