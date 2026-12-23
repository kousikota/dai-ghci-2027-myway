from fastapi import APIRouter

from app.api.deps import CurrentTeacher
from app.schemas.accounts import ClassOut, StudentSummary

router = APIRouter(prefix="/teacher", tags=["teacher"])


@router.get("/classes")
def list_my_classes(teacher: CurrentTeacher) -> list[ClassOut]:
    """The signed-in teacher's classes and students. Other teachers' classes are never included."""
    return [
        ClassOut(
            id=school_class.id,
            grade=school_class.grade,
            section=school_class.section,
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
