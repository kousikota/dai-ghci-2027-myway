from fastapi import APIRouter, status

from app.api.deps import CurrentStudent, DbSession
from app.schemas.accounts import StudentClassOut
from app.schemas.lessons import ExitAnswersIn, ExitAnswersSaved, Slip, TopicOut, TopicSummary
from app.services import lessons

router = APIRouter(prefix="/student", tags=["student"])


@router.get("/class")
def read_my_class(student: CurrentStudent) -> StudentClassOut:
    school_class = student.school_class
    return StudentClassOut(
        grade=school_class.grade, section=school_class.section, label=school_class.label
    )


@router.get("/topics")
def list_my_topics(student: CurrentStudent, db: DbSession) -> list[TopicSummary]:
    """Topics published to the student's own class, newest first."""
    return lessons.list_topics(db, student)


@router.get("/topics/{lesson_id}")
def read_topic(lesson_id: int, student: CurrentStudent, db: DbSession) -> TopicOut:
    return lessons.get_topic(db, student, lesson_id)


@router.post("/topics/{lesson_id}/exit-tickets/{slip}", status_code=status.HTTP_201_CREATED)
def answer_exit_ticket(
    lesson_id: int, slip: Slip, body: ExitAnswersIn, student: CurrentStudent, db: DbSession
) -> ExitAnswersSaved:
    """Save the student's answers. They are not marked here: the teacher sees the results."""
    record = lessons.submit_answers(db, student, lesson_id, slip, body.answers, body.feeling)
    return ExitAnswersSaved(slip=slip, submitted_at=record.submitted_at)
