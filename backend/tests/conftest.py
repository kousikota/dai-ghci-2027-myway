from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import Settings
from app.main import create_app
from app.services.accounts import create_class, create_student, create_teacher
from app.storage.models import SchoolClass, Student, Teacher


@pytest.fixture
def app(tmp_path: Path) -> FastAPI:
    """A fresh app with its own in-memory database and files folder for each test."""
    return create_app(
        Settings(
            # Ignore the developer's backend/.env: tests set everything they rely on.
            _env_file=None,
            environment="test",
            database_url="sqlite://",
            files_dir=str(tmp_path / "files"),
            textbooks_dir=str(tmp_path / "textbooks"),
            packs_dir=str(tmp_path / "packs"),
            sample_packs_dir=str(tmp_path / "sample_packs"),
            demo_photos_dir=str(tmp_path / "demo_photos"),
        )
    )


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db(app: FastAPI) -> Iterator[Session]:
    with app.state.sessionmaker() as session:
        yield session


@pytest.fixture
def teacher(db: Session) -> Teacher:
    return create_teacher(db, "asha@school.test", "teacher-pass", "Asha (test)")


@pytest.fixture
def class_4a(db: Session, teacher: Teacher) -> SchoolClass:
    return create_class(db, teacher, 4, "A")


@pytest.fixture
def student(db: Session, class_4a: SchoolClass) -> Student:
    return create_student(db, class_4a, 24, "kite17")
