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
