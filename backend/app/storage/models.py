"""Database tables.

Student data is deliberately minimal (SKILL.md section 7): a username built from class and roll
number, a password hash, and a display name only when parental consent is recorded.
"""

from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.storage.db import Base, utcnow


class Teacher(Base):
    __tablename__ = "teachers"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(100))
    created_at: Mapped[datetime] = mapped_column(default=utcnow)

    classes: Mapped[list["SchoolClass"]] = relationship(
        back_populates="teacher", cascade="all, delete-orphan", order_by="SchoolClass.grade"
    )


class SchoolClass(Base):
    """A grade and section, such as 4A. One school in the prototype, so 4A is unique."""

    __tablename__ = "classes"
    __table_args__ = (
        UniqueConstraint("grade", "section"),
        CheckConstraint("grade BETWEEN 3 AND 6", name="grade_in_range"),
        CheckConstraint("length(section) = 1", name="section_one_letter"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"))
    grade: Mapped[int]
    section: Mapped[str] = mapped_column(String(1))
    created_at: Mapped[datetime] = mapped_column(default=utcnow)

    teacher: Mapped[Teacher] = relationship(back_populates="classes")
    students: Mapped[list["Student"]] = relationship(
        back_populates="school_class", cascade="all, delete-orphan", order_by="Student.roll_number"
    )

    @property
    def label(self) -> str:
        return f"{self.grade}{self.section}"


class Student(Base):
    __tablename__ = "students"
    __table_args__ = (
        UniqueConstraint("class_id", "roll_number"),
        CheckConstraint("display_name IS NULL OR name_consent", name="name_requires_consent"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"))
    roll_number: Mapped[int]
    username: Mapped[str] = mapped_column(String(8), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    # Stored only when the teacher has recorded parental consent; shown on teacher screens only.
    display_name: Mapped[str | None] = mapped_column(String(100), default=None)
    name_consent: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)

    school_class: Mapped[SchoolClass] = relationship(back_populates="students")


class AuthSession(Base):
    """A signed-in device. Only a SHA-256 hash of the cookie token is stored."""

    __tablename__ = "auth_sessions"
    __table_args__ = (CheckConstraint("role IN ('teacher', 'student')", name="known_role"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    role: Mapped[str] = mapped_column(String(10))
    user_id: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    expires_at: Mapped[datetime]
