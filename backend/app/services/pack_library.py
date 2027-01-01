"""Ready-made packs: made ahead of time with Claude Code and the myway skill.

The prototype runs no AI model of its own (the team's laptop may not run one), so the AI content
for the demo chapters is made in advance and stored as files, in the same JSON shape as
`app/schemas/pack.py`. They are adapted from copyright textbooks, so they stay in the gitignored
data folder.

The sample packs are the exception: `app/library/sample_packs` holds packs for a few of the
Samacheer Kalvi sample chapters, whose short texts the team wrote itself, so they are committed
and a fresh copy of the repository has real lessons to show. Folders are searched in order, so
the team's own pack for a chapter wins over a sample one.

A lesson teaches one part of a chapter, and a chapter can have several parts, each with its own
pack per language:
    <packs_dir>/<chapter id>.<language>.json            part 1
    <packs_dir>/<chapter id>.<part>.<language>.json     parts 2 to 9
"""

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import get_args

from pydantic import ValidationError

from app.schemas.pack import Language, Pack

# Chapter ids are made by us (see app/library), but check anyway: they become file names.
CHAPTER_ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
LANGUAGES: tuple[Language, ...] = get_args(Language)
MAX_PARTS = 9
# One folder of packs, or several searched in order (the first that has the file wins).
PackDirs = Path | tuple[Path, ...]


class DamagedPack(ValueError):
    """A ready-made pack file exists but is not a valid pack."""


@dataclass(frozen=True)
class ReadyPart:
    """One prepared lesson of a chapter: which part it teaches, and in which languages."""

    part: int
    name: str
    covers: str
    languages: tuple[Language, ...]


def pack_file(
    packs_dir: PackDirs, chapter_id: str, language: Language, part: int = 1
) -> Path | None:
    if not CHAPTER_ID.fullmatch(chapter_id) or len(chapter_id) > 40:
        return None
    if not 1 <= part <= MAX_PARTS:
        return None
    middle = "" if part == 1 else f".{part}"
    folders = (packs_dir,) if isinstance(packs_dir, Path) else packs_dir
    for folder in folders:
        path = folder / f"{chapter_id}{middle}.{language}.json"
        if path.is_file():
            return path
    return None


def ready_made_pack(
    packs_dir: PackDirs, chapter_id: str, language: Language, part: int = 1
) -> Pack | None:
    """The stored pack for a part of a chapter in a language, or None if there is none."""
    path = pack_file(packs_dir, chapter_id, language, part)
    if path is None:
        return None
    try:
        return Pack.model_validate_json(path.read_bytes())
    except (ValidationError, OSError) as error:
        raise DamagedPack(f"{path.name} is not a valid pack") from error


def ready_made_languages(packs_dir: PackDirs, chapter_id: str, part: int = 1) -> list[Language]:
    """The languages a part of a chapter has a ready-made pack in, in the app's language order."""
    return [lang for lang in LANGUAGES if pack_file(packs_dir, chapter_id, lang, part) is not None]


@lru_cache(maxsize=512)
def _label(path: Path, changed: float) -> tuple[str, str]:
    """A pack's part name and what it covers, read from its `meta` without checking the rest.
    Cached until the file changes (`changed` is its modification time)."""
    try:
        meta = json.loads(path.read_bytes())["meta"]
        return str(meta.get("part") or meta.get("title") or ""), str(meta.get("covers") or "")
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return "", ""


def ready_made_parts(packs_dir: PackDirs, chapter_id: str) -> list[ReadyPart]:
    """The prepared lessons of a chapter, in order. Each is named from its English pack, or from
    the first language it has."""
    parts = []
    for part in range(1, MAX_PARTS + 1):
        languages = ready_made_languages(packs_dir, chapter_id, part)
        path = pack_file(packs_dir, chapter_id, languages[0], part) if languages else None
        if path is None:
            continue
        name, covers = _label(path, path.stat().st_mtime)
        parts.append(ReadyPart(part=part, name=name, covers=covers, languages=tuple(languages)))
    return parts
