from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.schemas.pack import Board

Password = Annotated[str, Field(min_length=1, max_length=128)]


class TeacherLoginRequest(BaseModel):
    email: Annotated[str, Field(min_length=3, max_length=254)]
    password: Password


class StudentLoginRequest(BaseModel):
    username: Annotated[str, Field(min_length=3, max_length=8)]
    password: Password


class TeacherOut(BaseModel):
    role: Literal["teacher"] = "teacher"
    id: int
    email: str
    display_name: str


class StudentOut(BaseModel):
    """What a signed-in student sees about themselves. No name: names are teacher-only."""

    role: Literal["student"] = "student"
    id: int
    username: str
    grade: int
    section: str
    roll_number: int


CurrentUser = Annotated[TeacherOut | StudentOut, Field(discriminator="role")]


class StudentSummary(BaseModel):
    """A student as their teacher sees them."""

    id: int
    username: str
    roll_number: int
    display_name: str | None


class StudentCreate(BaseModel):
    """What a teacher gives to add a student. The username is worked out from these."""

    grade: int
    section: Annotated[str, Field(min_length=1, max_length=2)]
    roll_number: int
    password: Password


class PasswordChange(BaseModel):
    current_password: Password
    new_password: Password


class StudentPassword(BaseModel):
    password: Password


class StudentCreated(BaseModel):
    student: StudentSummary
    class_label: str
    # True when the section did not exist and was made for this student.
    class_created: bool


class ClassOut(BaseModel):
    id: int
    grade: int
    section: str
    board: Board
    label: str
    students: list[StudentSummary]


class StudentClassOut(BaseModel):
    grade: int
    section: str
    label: str
