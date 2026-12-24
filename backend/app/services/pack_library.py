"""Ready-made packs: made ahead of time with Claude Code and the myway skill.

The prototype runs no AI model of its own (the team's laptop may not run one), so the AI content
for the demo chapters is made in advance and stored as files, one per chapter and language:
`<packs_dir>/<chapter id>.<language>.json`, in the same JSON shape as `app/schemas/pack.py`.
They are adapted from copyright textbooks, so they stay in the gitignored data folder.
"""

import re
from pathlib import Path
from typing import get_args

from pydantic import ValidationError

from app.schemas.pack import Language, Pack

# Chapter ids are made by us (see app/library), but check anyway: they become file names.
CHAPTER_ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
LANGUAGES: tuple[Language, ...] = get_args(Language)


class DamagedPack(ValueError):
    """A ready-made pack file exists but is not a valid pack."""


def pack_file(packs_dir: Path, chapter_id: str, language: Language) -> Path | None:
    if not CHAPTER_ID.fullmatch(chapter_id) or len(chapter_id) > 40:
        return None
    path = packs_dir / f"{chapter_id}.{language}.json"
    return path if path.is_file() else None


def ready_made_pack(packs_dir: Path, chapter_id: str, language: Language) -> Pack | None:
    """The stored pack for a chapter in a language, or None if there is none."""
    path = pack_file(packs_dir, chapter_id, language)
    if path is None:
        return None
    try:
        return Pack.model_validate_json(path.read_bytes())
    except (ValidationError, OSError) as error:
        raise DamagedPack(f"{path.name} is not a valid pack") from error


def ready_made_languages(packs_dir: Path, chapter_id: str) -> list[Language]:
    """The languages a chapter has a ready-made pack in, in the app's language order."""
    return [lang for lang in LANGUAGES if pack_file(packs_dir, chapter_id, lang) is not None]
