"""CurriculumContextService: the preset chapter library.

Two sources, both lists shipped with the code:
- `app/library/ncert_chapters.json`: the real NCERT class 3-6 chapters (English editions). Only
  the facts about each chapter are committed (title, book, link). The chapter text is downloaded
  once to settings.textbooks_dir by `npm run textbooks`, because the books are copyright.
- `app/library/samacheer_placeholders.json`: PLACEHOLDER Samacheer Kalvi chapters with short
  original summaries, until the real Tamil Nadu SCERT books are added.

Subjects follow each board: NCERT teaches "The World Around Us" in classes 3-5 instead of
separate Science and Social Science.
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.pack import Board

Subject = Literal["maths", "english", "evs", "science", "social"]

LIBRARY_DIR = Path(__file__).resolve().parent.parent / "library"
LIBRARY_FILES = ("ncert_chapters.json", "samacheer_placeholders.json")

SUBJECT_NAMES: dict[Subject, str] = {
    "maths": "Mathematics",
    "english": "English",
    "evs": "The World Around Us",
    "science": "Science",
    "social": "Social Science",
}


class Chapter(BaseModel):
    id: str
    board: Board
    grade: int = Field(ge=3, le=6)
    subject: Subject
    title: str
    book: str | None = None
    number: int | None = None
    source_url: str | None = None
    # Where the downloaded text is, relative to settings.textbooks_dir.
    text_file: str | None = None
    # Placeholder chapters carry their (original, made-up) text inline.
    text: str | None = None

    @property
    def placeholder(self) -> bool:
        return self.text_file is None

    @property
    def subject_name(self) -> str:
        return subject_name(self.subject)


def subject_name(subject: Subject) -> str:
    return SUBJECT_NAMES[subject]


class _Library(BaseModel):
    chapters: list[Chapter]


@lru_cache
def load_library(directory: Path = LIBRARY_DIR) -> tuple[Chapter, ...]:
    chapters: list[Chapter] = []
    for name in LIBRARY_FILES:
        path = directory / name
        if path.exists():
            text = path.read_text(encoding="utf-8")
            chapters += _Library.model_validate(json.loads(text)).chapters
    ids = [chapter.id for chapter in chapters]
    if len(ids) != len(set(ids)):
        raise ValueError(f"Duplicate chapter ids in {directory}")
    return tuple(chapters)


def list_chapters(
    board: Board | None = None, grade: int | None = None, subject: Subject | None = None
) -> list[Chapter]:
    return [
        chapter
        for chapter in load_library()
        if (board is None or chapter.board == board)
        and (grade is None or chapter.grade == grade)
        and (subject is None or chapter.subject == subject)
    ]


def get_chapter(chapter_id: str) -> Chapter | None:
    return next((c for c in load_library() if c.id == chapter_id), None)


def _text_path(chapter: Chapter, textbooks_dir: Path) -> Path | None:
    if chapter.text_file is None:
        return None
    path = (textbooks_dir / chapter.text_file).resolve()
    return path if path.is_relative_to(textbooks_dir.resolve()) and path.is_file() else None


def text_available(chapter: Chapter, textbooks_dir: Path) -> bool:
    return chapter.text is not None or _text_path(chapter, textbooks_dir) is not None


def chapter_text(chapter: Chapter, textbooks_dir: Path) -> str | None:
    """The chapter's text, or None when it has not been downloaded on this machine."""
    if chapter.text is not None:
        return chapter.text
    path = _text_path(chapter, textbooks_dir)
    text = path.read_text(encoding="utf-8").strip() if path else ""
    return text or None
