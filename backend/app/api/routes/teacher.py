from typing import cast

from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentTeacher, DbSession
from app.schemas.accounts import (
    ClassOut,
    StudentCreate,
    StudentCreated,
    StudentPassword,
    StudentSummary,
)
from app.schemas.pack import Board
from app.services.accounts import AccountError, add_student, set_student_password

router = APIRouter(prefix="/teacher", tags=["teacher"])


@router.get("/classes")
def list_my_classes(teacher: CurrentTeacher) -> list[ClassOut]:
    """The signed-in teacher's classes and students. Other teachers' classes are never included."""
    return [
        ClassOut(
            id=school_class.id,
            grade=school_class.grade,
            section=school_class.section,
            board=cast(Board, school_class.board),
            label=school_class.label,
            students=[
                StudentSummary(
                    id=student.id,
                    username=student.username,
                    roll_number=student.roll_number,
                    display_name=student.display_name if student.name_consent else None,
                )
                for student in school_class.students
            ],
        )
        for school_class in teacher.classes
    ]


@router.post("/students", status_code=status.HTTP_201_CREATED)
def create_student(body: StudentCreate, teacher: CurrentTeacher, db: DbSession) -> StudentCreated:
    """Add a student to one of the teacher's classes. The password is never sent back."""
    try:
        student, class_created = add_student(
            db, teacher, body.grade, body.section, body.roll_number, body.password
        )
    except AccountError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    return StudentCreated(
        student=StudentSummary(
            id=student.id,
            username=student.username,
            roll_number=student.roll_number,
            display_name=None,
        ),
        class_label=student.school_class.label,
        class_created=class_created,
    )


@router.put("/students/{student_id}/password", status_code=status.HTTP_204_NO_CONTENT)
def set_password_of_student(
    student_id: int, body: StudentPassword, teacher: CurrentTeacher, db: DbSession
) -> None:
    """Give one of the teacher's students a new password. A student of another teacher is
    reported the same way as one that does not exist."""
    try:
        set_student_password(db, teacher, student_id, body.password)
    except AccountError as error:
        code = (
            status.HTTP_404_NOT_FOUND
            if "not in your classes" in str(error)
            else status.HTTP_422_UNPROCESSABLE_CONTENT
        )
        raise HTTPException(code, str(error)) from error
