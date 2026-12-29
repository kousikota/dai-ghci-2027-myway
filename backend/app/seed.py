"""Create the demo accounts: one teacher, classes 3A, 4A, 4B, 5A and 6B, and ten fictional
students.

    python -m app.seed            # create anything missing; leave existing accounts alone
    python -m app.seed --reset    # delete all accounts and sessions first

All accounts are FICTIONAL DEMO DATA, and the passwords are public on purpose. Never seed real
people. Refuses to run when MYWAY_ENVIRONMENT=production.
"""

import argparse
import sys
from dataclasses import dataclass

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.services.accounts import create_class, create_student, create_teacher
from app.storage.db import create_tables, make_engine, make_sessionmaker
from app.storage.models import AuthSession, SchoolClass, Student, Teacher

DEMO_TEACHER_EMAIL = "teacher@myway.demo"
DEMO_TEACHER_PASSWORD = "teach-demo-2027"
DEMO_TEACHER_NAME = "Demo Teacher"


@dataclass(frozen=True)
class DemoStudent:
    grade: int
    section: str
    roll_number: int
    password: str
    display_name: str | None = None  # set only to demonstrate recorded consent


DEMO_STUDENTS = (
    DemoStudent(3, "A", 5, "lotus63"),
    DemoStudent(3, "A", 12, "panda29"),
    DemoStudent(4, "A", 7, "mango42"),
    DemoStudent(4, "A", 24, "kite17", display_name="Meena (demo)"),
    DemoStudent(4, "B", 3, "pearl84"),
    DemoStudent(4, "B", 15, "comet26"),
    DemoStudent(5, "A", 9, "maple47"),
    DemoStudent(5, "A", 21, "robin35"),
    DemoStudent(6, "B", 3, "river58"),
    DemoStudent(6, "B", 17, "tiger31"),
)


def seed(db: Session, *, reset: bool = False) -> list[str]:
    """Create missing demo accounts and return a line for each account created."""
    if reset:
        for model in (AuthSession, Student, SchoolClass, Teacher):
            db.execute(delete(model))
        db.commit()

    created: list[str] = []
    teacher = db.scalar(select(Teacher).where(Teacher.email == DEMO_TEACHER_EMAIL))
    if teacher is None:
        teacher = create_teacher(db, DEMO_TEACHER_EMAIL, DEMO_TEACHER_PASSWORD, DEMO_TEACHER_NAME)
        created.append(f"teacher  {DEMO_TEACHER_EMAIL} / {DEMO_TEACHER_PASSWORD}")

    for demo in DEMO_STUDENTS:
        school_class = db.scalar(
            select(SchoolClass).where(
                SchoolClass.grade == demo.grade, SchoolClass.section == demo.section
            )
        )
        if school_class is None:
            school_class = create_class(db, teacher, demo.grade, demo.section)
        username = f"{demo.grade}{demo.section}{demo.roll_number}"
        if db.scalar(select(Student).where(Student.username == username)) is None:
            create_student(
                db,
                school_class,
                demo.roll_number,
                demo.password,
                display_name=demo.display_name,
                name_consent=demo.display_name is not None,
            )
            created.append(f"student  {username} / {demo.password}")
    return created


def main() -> int:
    parser = argparse.ArgumentParser(description="Create MyWay demo accounts.")
    parser.add_argument("--reset", action="store_true", help="delete all accounts first")
    args = parser.parse_args()

    settings = get_settings()
    if settings.environment == "production":
        print("Refusing to seed demo accounts in production.", file=sys.stderr)
        return 1

    engine = make_engine(settings.database_url)
    create_tables(engine)
    with make_sessionmaker(engine)() as db:
        created = seed(db, reset=args.reset)
    print("\n".join(created) if created else "Demo accounts already exist.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
