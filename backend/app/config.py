"""Settings read from environment variables (prefix MYWAY_) or backend/.env."""

from functools import lru_cache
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


@lru_cache
def get_settings() -> Settings:
    return Settings()
