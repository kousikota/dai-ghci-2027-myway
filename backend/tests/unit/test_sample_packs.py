"""The committed sample packs (app/library/sample_packs): real lessons for a few of the Samacheer
Kalvi sample chapters, in English, Tamil and Hindi, so a fresh copy of the repository has more
than placeholder content."""

import json
import re
from pathlib import Path

import pytest

from app.config import Settings
from app.schemas.pack import Pack
from app.services.curriculum import SUBJECT_NAMES, get_chapter
from app.services.pack_library import pack_file, ready_made_pack, ready_made_parts
from app.services.validation import validate_pack
from tests.helpers import example_spec

SAMPLE_DIR = Path(Settings(_env_file=None).sample_packs_dir)
FILES = sorted(SAMPLE_DIR.glob("*.json"))


def test_there_are_sample_packs() -> None:
    assert len(FILES) >= 12
    # Every sample lesson comes in all three languages.
    by_chapter: dict[str, set[str]] = {}
    for path in FILES:
        chapter_id, language, _ = path.name.split(".")
        by_chapter.setdefault(chapter_id, set()).add(language)
    assert all(languages == {"en", "ta", "hi"} for languages in by_chapter.values())


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.name)
def test_a_sample_pack_is_a_finished_lesson_for_a_sample_chapter(path: Path) -> None:
    chapter_id, language, _ = path.name.split(".")
    chapter = get_chapter(chapter_id)
    pack = Pack.model_validate_json(path.read_bytes())
    report = validate_pack(pack)

    # Only chapters whose text the team wrote itself: never a pack adapted from a textbook.
    assert chapter is not None and chapter.board == "Samacheer Kalvi" and chapter.text
    assert (pack.meta.grade, pack.meta.board, pack.meta.language) == (
        chapter.grade,
        chapter.board,
        language,
    )
    if language == "en":
        assert pack.meta.title == chapter.title
        assert pack.meta.subject == SUBJECT_NAMES[chapter.subject]
    else:
        # Students see the lesson and chapter names in the pack's own language.
        assert pack.meta.chapter and pack.meta.title != chapter.title
    assert pack.meta.part and pack.meta.covers
    assert report.errors == [] and report.warnings == []
    for pathway in (pack.tiers.curiosity, pack.tiers.scaffolded, pack.tiers.accessible):
        assert len(pathway.try_it or []) == 3
        assert pathway.picture is not None and pathway.picture.svg.startswith("<svg ")
        # Tamil joins words that English and Hindi write apart, so its scripts have fewer words.
        shortest = 80 if language == "ta" else 110
        spoken = re.sub(r"\[(long )?pause\]", "", pathway.audio or "").split()
        assert shortest <= len(spoken) <= 180
    assert len(pack.tiers.curiosity.think or []) == 2


def test_a_sample_pack_is_used_when_the_team_has_no_pack_of_its_own(tmp_path: Path) -> None:
    own = tmp_path / "packs"
    chapter_id = FILES[0].name.split(".")[0]

    assert pack_file(own, chapter_id, "en") is None
    assert pack_file((own, SAMPLE_DIR), chapter_id, "en") == SAMPLE_DIR / f"{chapter_id}.en.json"
    parts = ready_made_parts((own, SAMPLE_DIR), chapter_id)
    assert [part.languages for part in parts] == [("en", "ta", "hi")]


def test_the_teams_own_pack_wins_over_a_sample_pack(tmp_path: Path) -> None:
    own = tmp_path / "packs"
    own.mkdir()
    chapter_id = FILES[0].name.split(".")[0]
    (own / f"{chapter_id}.en.json").write_text(json.dumps(example_spec()), encoding="utf-8")

    pack = ready_made_pack((own, SAMPLE_DIR), chapter_id, "en")

    assert pack is not None and pack.meta.slug == example_spec()["meta"]["slug"]
