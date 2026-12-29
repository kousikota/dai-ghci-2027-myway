"""Database tables.

Student data is deliberately minimal (SKILL.md section 7): a username built from class and roll
number, a password hash, and a display name only when parental consent is recorded.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, CheckConstraint, ForeignKey, String, Text, UniqueConstraint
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
    """A grade and section, such as 4A, and the board it follows.

    One school in the prototype, so 4A is unique.
    """

    __tablename__ = "classes"
    __table_args__ = (
        UniqueConstraint("grade", "section"),
        CheckConstraint("grade BETWEEN 3 AND 6", name="grade_in_range"),
        CheckConstraint("length(section) = 1", name="section_one_letter"),
        CheckConstraint("board IN ('NCERT', 'Samacheer Kalvi')", name="board_known"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"))
    grade: Mapped[int]
    section: Mapped[str] = mapped_column(String(1))
    board: Mapped[str] = mapped_column(String(40), default="NCERT", server_default="NCERT")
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


class Lesson(Base):
    """A teacher's lesson: its source (a photo or a preset chapter) and the generated pack.

    status: draft (source text only) -> generated (has a pack) -> approved -> published.
    """

    __tablename__ = "lessons"
    __table_args__ = (
        CheckConstraint("source IN ('image', 'preset')", name="known_source"),
        CheckConstraint(
            "status IN ('draft', 'generated', 'approved', 'published')", name="known_status"
        ),
        CheckConstraint("language IN ('en', 'ta', 'hi')", name="known_language"),
        CheckConstraint("grade BETWEEN 3 AND 6", name="lesson_grade_in_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"))
    source: Mapped[str] = mapped_column(String(10))
    chapter_id: Mapped[str | None] = mapped_column(String(40), default=None)
    # Which part of the chapter the lesson teaches: a chapter can have several prepared lessons.
    chapter_part: Mapped[int] = mapped_column(default=1, server_default="1")
    # Stored file name inside settings.files_dir, for lessons made from a photo.
    image_file: Mapped[str | None] = mapped_column(String(80), default=None)
    title: Mapped[str] = mapped_column(String(200))
    board: Mapped[str] = mapped_column(String(40))
    grade: Mapped[int]
    subject: Mapped[str] = mapped_column(String(40))
    language: Mapped[str] = mapped_column(String(2))
    source_text: Mapped[str] = mapped_column(Text)
    # Parts of the photo the text reader could not make out (JSON list of strings).
    source_unsure: Mapped[list[str]] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(10), default="draft")
    pack: Mapped[dict[str, Any] | None] = mapped_column(JSON, default=None)
    generated_by: Mapped[str | None] = mapped_column(String(40), default=None)
    generation_ms: Mapped[int | None] = mapped_column(default=None)
    created_at: Mapped[datetime] = mapped_column(default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(default=utcnow, onupdate=utcnow)
    approved_at: Mapped[datetime | None] = mapped_column(default=None)

    teacher: Mapped[Teacher] = relationship()
    publications: Mapped[list["Publication"]] = relationship(
        back_populates="lesson", cascade="all, delete-orphan"
    )


class Publication(Base):
    """A lesson made visible to one class."""

    __tablename__ = "publications"
    __table_args__ = (UniqueConstraint("lesson_id", "class_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"))
    published_at: Mapped[datetime] = mapped_column(default=utcnow)

    lesson: Mapped[Lesson] = relationship(back_populates="publications")
    school_class: Mapped[SchoolClass] = relationship()


class ExitTicketAnswer(Base):
    """One student's answers to one exit-ticket slip (A before the handout, B after)."""

    __tablename__ = "exit_ticket_answers"
    __table_args__ = (
        UniqueConstraint("student_id", "lesson_id", "slip"),
        CheckConstraint("slip IN ('a', 'b')", name="known_slip"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"))
    lesson_id: Mapped[int] = mapped_column(ForeignKey("lessons.id", ondelete="CASCADE"))
    slip: Mapped[str] = mapped_column(String(1))
    answers: Mapped[list[str]] = mapped_column(JSON)
    correct: Mapped[int]
    # The face the child chose for "How did this feel?": easy, okay or hard. None when skipped.
    feeling: Mapped[str | None] = mapped_column(String(5), default=None)
    submitted_at: Mapped[datetime] = mapped_column(default=utcnow)

    student: Mapped[Student] = relationship()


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
