from fastapi import APIRouter

from app.api.deps import CurrentStudent
from app.schemas.accounts import StudentClassOut

router = APIRouter(prefix="/student", tags=["student"])


@router.get("/class")
def read_my_class(student: CurrentStudent) -> StudentClassOut:
    school_class = student.school_class
    return StudentClassOut(
        grade=school_class.grade, section=school_class.section, label=school_class.label
    )
