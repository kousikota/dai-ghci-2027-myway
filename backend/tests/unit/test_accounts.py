import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.services.accounts import (
    AccountError,
    authenticate_student,
    authenticate_teacher,
    create_class,
    create_student,
    create_teacher,
)
from app.storage.models import SchoolClass, Student, Teacher


def test_student_username_is_generated_from_class_and_roll(
    db: Session, class_4a: SchoolClass
) -> None:
    student = create_student(db, class_4a, 7, "mango42")

    assert student.username == "4A7"
    assert student.password_hash != "mango42"


def test_duplicate_roll_number_is_rejected(db: Session, class_4a: SchoolClass) -> None:
    create_student(db, class_4a, 7, "mango42")

    with pytest.raises(AccountError, match="already taken"):
        create_student(db, class_4a, 7, "other99")


def test_duplicate_class_is_rejected(db: Session, teacher: Teacher, class_4a: SchoolClass) -> None:
    with pytest.raises(AccountError, match="already exists"):
        create_class(db, teacher, 4, "a")


def test_class_records_its_board(db: Session, teacher: Teacher) -> None:
    assert create_class(db, teacher, 5, "C").board == "NCERT"
    assert create_class(db, teacher, 5, "D", board="Samacheer Kalvi").board == "Samacheer Kalvi"


def test_unknown_board_is_refused_by_the_database(db: Session, teacher: Teacher) -> None:
    db.add(SchoolClass(teacher=teacher, grade=5, section="E", board="CBSE"))

    with pytest.raises(IntegrityError):
        db.commit()


def test_invalid_grade_is_rejected(db: Session, teacher: Teacher) -> None:
    with pytest.raises(AccountError, match="Grade"):
        create_class(db, teacher, 9, "A")


def test_short_password_is_rejected(db: Session, class_4a: SchoolClass) -> None:
    with pytest.raises(AccountError, match="at least"):
        create_student(db, class_4a, 1, "abc")


def test_name_requires_consent(db: Session, class_4a: SchoolClass) -> None:
    with pytest.raises(AccountError, match="consent"):
        create_student(db, class_4a, 3, "river58", display_name="Somebody")


def test_database_also_blocks_a_name_without_consent(db: Session, class_4a: SchoolClass) -> None:
    db.add(
        Student(
            school_class=class_4a,
            roll_number=4,
            username="4A4",
            password_hash="x",
            display_name="Somebody",
            name_consent=False,
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()


def test_name_is_stored_with_consent(db: Session, class_4a: SchoolClass) -> None:
    student = create_student(
        db, class_4a, 5, "lotus11", display_name="Meena (test)", name_consent=True
    )
    assert student.display_name == "Meena (test)"


def test_teacher_email_is_case_insensitive_and_unique(db: Session, teacher: Teacher) -> None:
    assert authenticate_teacher(db, "  ASHA@school.TEST ", "teacher-pass") == teacher
    with pytest.raises(AccountError, match="already exists"):
        create_teacher(db, "Asha@School.test", "another-pass", "Copy")


def test_authenticate_student(db: Session, student: Student) -> None:
    assert authenticate_student(db, "4a24", "kite17") == student
    assert authenticate_student(db, "4A24", "wrong-pass") is None
    assert authenticate_student(db, "6B99", "kite17") is None
    assert authenticate_student(db, "nonsense", "kite17") is None
