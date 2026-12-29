from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.seed import DEMO_TEACHER_EMAIL, DEMO_TEACHER_PASSWORD, seed
from app.services.accounts import authenticate_student, authenticate_teacher
from app.storage.models import SchoolClass, Student, Teacher


def count(db: Session, model: type[Teacher] | type[SchoolClass] | type[Student]) -> int:
    return db.scalar(select(func.count()).select_from(model)) or 0


def test_seed_creates_five_classes_and_ten_students(db: Session) -> None:
    created = seed(db)

    assert len(created) == 11
    assert count(db, Teacher) == 1
    assert sorted(c.label for c in db.scalars(select(SchoolClass))) == [
        "3A",
        "4A",
        "4B",
        "5A",
        "6B",
    ]
    assert sorted(db.scalars(select(Student.username))) == [
        "3A12",
        "3A5",
        "4A24",
        "4A7",
        "4B15",
        "4B3",
        "5A21",
        "5A9",
        "6B17",
        "6B3",
    ]
    assert authenticate_teacher(db, DEMO_TEACHER_EMAIL, DEMO_TEACHER_PASSWORD) is not None
    assert authenticate_student(db, "6B17", "tiger31") is not None


def test_only_the_consenting_demo_student_has_a_name(db: Session) -> None:
    seed(db)

    named = db.scalars(select(Student).where(Student.display_name.is_not(None))).all()
    assert [(s.username, s.name_consent) for s in named] == [("4A24", True)]


def test_seed_is_idempotent_and_reset_recreates(db: Session) -> None:
    seed(db)

    assert seed(db) == []
    assert count(db, Student) == 10

    assert len(seed(db, reset=True)) == 11
    assert count(db, Student) == 10
