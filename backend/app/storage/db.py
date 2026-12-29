"""Database engine and session factory.

The prototype uses SQLite and creates tables at start-up (no migrations yet). Once the schema
must survive changes with real data, add Alembic.
"""

from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import Engine, create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool


class Base(DeclarativeBase):
    pass


def utcnow() -> datetime:
    """Current UTC time without tzinfo (SQLite stores naive datetimes; all times are UTC)."""
    return datetime.now(UTC).replace(tzinfo=None)


def make_engine(url: str) -> Engine:
    if not url.startswith("sqlite"):
        return create_engine(url)

    in_memory = url in ("sqlite://", "sqlite:///:memory:")
    if not in_memory:
        Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)

    engine = create_engine(
        url,
        connect_args={"check_same_thread": False},
        # One shared connection, so every session sees the same in-memory database.
        poolclass=StaticPool if in_memory else None,
    )

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection: Any, _record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def make_sessionmaker(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, expire_on_commit=False)


def create_tables(engine: Engine) -> None:
    from app.storage import models  # noqa: F401  (registers the tables on Base.metadata)

    Base.metadata.create_all(engine)
    _add_missing_columns(engine)


def _add_missing_columns(engine: Engine) -> None:
    """Bring an older database up to date, for columns added since it was made.

    create_all makes missing tables but never changes existing ones. Until Alembic arrives, each
    new column is added here with a default, so a demo database keeps its data.
    """
    if "board" not in {c["name"] for c in inspect(engine).get_columns("classes")}:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE classes ADD COLUMN board VARCHAR(40) NOT NULL DEFAULT 'NCERT'")
            )
    if "chapter_part" not in {c["name"] for c in inspect(engine).get_columns("lessons")}:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE lessons ADD COLUMN chapter_part INTEGER NOT NULL DEFAULT 1")
            )
    if "feeling" not in {c["name"] for c in inspect(engine).get_columns("exit_ticket_answers")}:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE exit_ticket_answers ADD COLUMN feeling VARCHAR(5)")
            )
