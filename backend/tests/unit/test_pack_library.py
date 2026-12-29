import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from sqlalchemy.orm import Session

from app.services import lessons
from app.services.pack_library import (
    DamagedPack,
    pack_file,
    ready_made_languages,
    ready_made_pack,
    ready_made_parts,
)
from app.storage.models import Teacher
from tests.helpers import example_spec

CHAPTER = "sk-4-maths-2"  # a placeholder chapter: its text is built in, no download needed


def store(packs_dir: Path, chapter_id: str, language: str, pack: object) -> None:
    packs_dir.mkdir(parents=True, exist_ok=True)
    text = pack if isinstance(pack, str) else json.dumps(pack)
    (packs_dir / f"{chapter_id}.{language}.json").write_text(text, encoding="utf-8")


def test_a_stored_pack_is_found_by_chapter_and_language(tmp_path: Path) -> None:
    store(tmp_path, CHAPTER, "ta", example_spec())

    pack = ready_made_pack(tmp_path, CHAPTER, "ta")

    assert pack is not None
    assert pack.meta.title == "Fractions: Halves and Quarters"
    assert ready_made_pack(tmp_path, CHAPTER, "en") is None
    assert ready_made_pack(tmp_path, "sk-4-maths-3", "ta") is None


def test_the_languages_with_a_pack_are_listed_in_app_order(tmp_path: Path) -> None:
    for language in ("hi", "en"):
        store(tmp_path, CHAPTER, language, example_spec())

    assert ready_made_languages(tmp_path, CHAPTER) == ["en", "hi"]
    assert ready_made_languages(tmp_path, "sk-4-maths-3") == []


def test_a_damaged_pack_is_reported_not_ignored(tmp_path: Path) -> None:
    store(tmp_path, CHAPTER, "en", "{ not json")
    broken = example_spec()
    del broken["exit_ticket"]
    store(tmp_path, CHAPTER, "hi", broken)

    for language in ("en", "hi"):
        with pytest.raises(DamagedPack):
            ready_made_pack(tmp_path, CHAPTER, language)  # type: ignore[arg-type]


@pytest.mark.parametrize("chapter_id", ["../secret", "a/b", "A-1", "", "x" * 41])
def test_only_well_formed_chapter_ids_become_file_names(tmp_path: Path, chapter_id: str) -> None:
    assert pack_file(tmp_path, chapter_id, "en") is None


def test_the_demo_refuses_a_lesson_without_a_ready_made_pack(
    app: FastAPI, db: Session, teacher: Teacher, tmp_path: Path
) -> None:
    lesson = lessons.create_from_chapter(db, teacher, CHAPTER, "en", tmp_path)

    with pytest.raises(lessons.Conflict, match="no ready-made pack"):
        lessons.generate(db, lesson, app.state.providers, packs_dir=tmp_path, ready_made_only=True)
    assert lesson.status == "draft"

    store(tmp_path, CHAPTER, "en", example_spec())
    lessons.generate(db, lesson, app.state.providers, packs_dir=tmp_path, ready_made_only=True)
    assert lesson.generated_by == lessons.READY_MADE


def part_pack(name: str, covers: str = "") -> dict[str, object]:
    pack = example_spec()
    pack["meta"]["part"] = name
    if covers:
        pack["meta"]["covers"] = covers
    return pack


def test_a_chapter_can_have_several_parts_each_with_its_own_pack(tmp_path: Path) -> None:
    store(tmp_path, CHAPTER, "en", part_pack("Halves", "Cutting a whole into two equal parts."))
    store(tmp_path, CHAPTER, "ta", part_pack("Halves in Tamil"))
    store(tmp_path, f"{CHAPTER}.2", "en", part_pack("Quarters", "Four equal parts."))
    store(tmp_path, f"{CHAPTER}.4", "hi", example_spec())  # part 3 is not prepared

    parts = ready_made_parts(tmp_path, CHAPTER)

    assert [(p.part, p.name, p.covers, p.languages) for p in parts] == [
        # Named from the English pack when there is one.
        (1, "Halves", "Cutting a whole into two equal parts.", ("en", "ta")),
        (2, "Quarters", "Four equal parts.", ("en",)),
        # A pack with no part name is named by its title.
        (4, "Fractions: Halves and Quarters", "", ("hi",)),
    ]
    assert ready_made_languages(tmp_path, CHAPTER, 2) == ["en"]
    second = ready_made_pack(tmp_path, CHAPTER, "en", 2)
    assert second is not None
    assert second.meta.part == "Quarters"
    assert ready_made_pack(tmp_path, CHAPTER, "en", 3) is None
    assert ready_made_parts(tmp_path, "sk-4-maths-3") == []


@pytest.mark.parametrize("part", [0, -1, 10, 99])
def test_only_parts_one_to_nine_exist(tmp_path: Path, part: int) -> None:
    store(tmp_path, CHAPTER, "en", example_spec())

    assert pack_file(tmp_path, CHAPTER, "en", part) is None


def test_a_part_whose_pack_cannot_be_read_is_still_listed(tmp_path: Path) -> None:
    store(tmp_path, CHAPTER, "en", "{ not json")

    assert [(p.part, p.name, p.languages) for p in ready_made_parts(tmp_path, CHAPTER)] == [
        (1, "", ("en",))
    ]
