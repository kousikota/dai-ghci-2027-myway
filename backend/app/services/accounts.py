"""Creating and authenticating teachers and students."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.passwords import hash_password, verify_password
from app.auth.usernames import InvalidStudentDetails, make_username, normalise_section
from app.auth.usernames import normalise_username as _normalise_username
from app.schemas.pack import Board
from app.storage.models import SchoolClass, Student, Teacher

MIN_PASSWORD_LENGTH = 6


class AccountError(ValueError):
    pass


def normalise_email(email: str) -> str:
    return email.strip().lower()


def _check_password(password: str) -> None:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise AccountError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")


def create_teacher(db: Session, email: str, password: str, display_name: str) -> Teacher:
    _check_password(password)
    email = normalise_email(email)
    if "@" not in email:
        raise AccountError("Enter a valid email address.")
    if db.scalar(select(Teacher).where(Teacher.email == email)):
        raise AccountError("A teacher with this email already exists.")
    teacher = Teacher(
        email=email, password_hash=hash_password(password), display_name=display_name.strip()
    )
    db.add(teacher)
    db.commit()
    return teacher


def create_class(
    db: Session, teacher: Teacher, grade: int, section: str, board: Board = "NCERT"
) -> SchoolClass:
    try:
        section = normalise_section(section)
        make_username(grade, section, 1)  # validates the grade
    except InvalidStudentDetails as error:
        raise AccountError(str(error)) from error
    existing = db.scalar(
        select(SchoolClass).where(SchoolClass.grade == grade, SchoolClass.section == section)
    )
    if existing:
        raise AccountError(f"Class {grade}{section} already exists.")
    school_class = SchoolClass(teacher=teacher, grade=grade, section=section, board=board)
    db.add(school_class)
    db.commit()
    return school_class


def create_student(
    db: Session,
    school_class: SchoolClass,
    roll_number: int,
    password: str,
    *,
    display_name: str | None = None,
    name_consent: bool = False,
) -> Student:
    """Create a student; the username is generated from the class and roll number."""
    _check_password(password)
    if display_name is not None and not name_consent:
        raise AccountError("A name can be stored only when parental consent is recorded.")
    try:
        username = make_username(school_class.grade, school_class.section, roll_number)
    except InvalidStudentDetails as error:
        raise AccountError(str(error)) from error
    if db.scalar(select(Student).where(Student.username == username)):
        raise AccountError(f"Username {username} is already taken.")
    student = Student(
        school_class=school_class,
        roll_number=roll_number,
        username=username,
        password_hash=hash_password(password),
        display_name=display_name.strip() if display_name else None,
        name_consent=name_consent,
    )
    db.add(student)
    db.commit()
    return student


def add_student(
    db: Session, teacher: Teacher, grade: int, section: str, roll_number: int, password: str
) -> tuple[Student, bool]:
    """A teacher adds a student to one of their classes, from the class, section and roll number.

    A section the teacher does not have yet is made along the way. Returns the student and
    whether the class is new. No name is taken: a name needs recorded parental consent.
    """
    _check_password(password)
    try:
        section = normalise_section(section)
        username = make_username(grade, section, roll_number)
    except InvalidStudentDetails as error:
        raise AccountError(str(error)) from error
    if db.scalar(select(Student).where(Student.username == username)):
        raise AccountError(
            f"Class {grade}{section} already has a student with roll number {roll_number}."
        )
    school_class = db.scalar(
        select(SchoolClass).where(SchoolClass.grade == grade, SchoolClass.section == section)
    )
    if school_class is not None and school_class.teacher_id != teacher.id:
        raise AccountError(f"Class {grade}{section} belongs to another teacher.")
    new_class = school_class is None
    if school_class is None:
        school_class = create_class(db, teacher, grade, section)
    return create_student(db, school_class, roll_number, password), new_class


def change_password(db: Session, user: Teacher | Student, current: str, new: str) -> None:
    """A signed-in teacher or student changes their own password, proving the current one."""
    if not verify_password(user.password_hash, current):
        raise AccountError("The current password is not right.")
    _check_password(new)
    if new == current:
        raise AccountError("The new password is the same as the current one.")
    user.password_hash = hash_password(new)
    db.commit()


def set_student_password(db: Session, teacher: Teacher, student_id: int, password: str) -> Student:
    """A teacher gives one of their own students a new password, for a child who forgot theirs."""
    student = db.get(Student, student_id)
    if student is None or student.school_class.teacher_id != teacher.id:
        raise AccountError("This student is not in your classes.")
    _check_password(password)
    student.password_hash = hash_password(password)
    db.commit()
    return student


def authenticate_teacher(db: Session, email: str, password: str) -> Teacher | None:
    teacher = db.scalar(select(Teacher).where(Teacher.email == normalise_email(email)))
    ok = verify_password(teacher.password_hash if teacher else None, password)
    return teacher if ok else None


def authenticate_student(db: Session, username: str, password: str) -> Student | None:
    canonical = _normalise_username(username)
    student = db.scalar(select(Student).where(Student.username == canonical)) if canonical else None
    ok = verify_password(student.password_hash if student else None, password)
    return student if ok else None
