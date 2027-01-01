"""Settings read from environment variables (prefix MYWAY_) or backend/.env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MYWAY_", env_file=".env", extra="ignore")

    app_name: str = "MyWay"
    environment: Literal["development", "test", "production"] = "development"

    # SQLite file relative to the backend folder; "sqlite://" gives an in-memory database (tests).
    database_url: str = "sqlite:///./data/myway.db"

    # Sign-in sessions last this many days on a device.
    session_days: int = 7
    # Send the session cookie over HTTPS only. Must be true anywhere other than local development.
    cookie_secure: bool = False

    # Uploaded photos, relative to the backend folder.
    files_dir: str = "./data/files"
    max_upload_mb: int = 10

    # Textbook PDFs and their text, downloaded once by `npm run textbooks`. Never committed:
    # the books are copyright, so they stay on the team's own machines.
    textbooks_dir: str = "./data/textbooks"

    # Packs made ahead of time with Claude Code and the myway skill, one file per chapter and
    # language. Never committed: they are adapted from copyright textbooks.
    packs_dir: str = "./data/packs"
    # True for the demo: a lesson without a ready-made pack is refused, instead of getting the
    # fake provider's placeholder pack.
    ready_made_only: bool = False
    # Sample packs that are committed: lessons for a few Samacheer Kalvi sample chapters, whose
    # texts the team wrote itself. Used for a chapter that has no pack in packs_dir.
    sample_packs_dir: str = str(Path(__file__).resolve().parent / "library" / "sample_packs")

    # The demo's known photos: pages prepared ahead of time, listed in library.json with their
    # text and chapter, and recognised on upload. Never committed: they are textbook pages.
    demo_photos_dir: str = "./data/demo_photos"

    # AI providers. The prototype runs no AI model of its own (it uses ready-made packs), so
    # only the fake providers exist, for tests and for lessons without a ready-made pack.
    extraction_provider: Literal["fake"] = "fake"
    generation_provider: Literal["fake"] = "fake"


@lru_cache
def get_settings() -> Settings:
    return Settings()
