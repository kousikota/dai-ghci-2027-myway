"""Request and response shapes for chapters, lessons, student topics and results."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.pack import Board, Example, Language, Pack, Picture, Word
from app.services.curriculum import Subject
from app.services.validation import ValidationReport

LessonStatus = Literal["draft", "generated", "approved", "published"]
Slip = Literal["a", "b"]
# The three faces on a slip, for "How did this feel?".
Feeling = Literal["easy", "okay", "hard"]


# --- teacher: chapter library and lessons ---------------------------------------------------


class ChapterPart(BaseModel):
    """A prepared lesson of a chapter: it teaches one part of the chapter, not all of it."""

    part: int
    name: str
    covers: str
    languages: list[Language]


class ChapterOut(BaseModel):
    id: str
    board: Board
    grade: int
    subject: Subject
    subject_name: str
    title: str
    book: str | None
    number: int | None
    source_url: str | None
    # A made-up placeholder chapter, not textbook content.
    placeholder: bool
    # False until the chapter's text is downloaded on this server (`npm run textbooks`).
    text_available: bool
    # Languages with a pack made ahead of time, for any part (app/services/pack_library.py).
    ready_made: list[Language] = []
    # The prepared lessons, one per part of the chapter that has a pack.
    parts: list[ChapterPart] = []


class PresetLessonCreate(BaseModel):
    chapter_id: Annotated[str, Field(min_length=1, max_length=40)]
    language: Language = "en"
    # Which prepared lesson of the chapter (ChapterOut.parts).
    part: Annotated[int, Field(ge=1, le=9)] = 1


class LessonUpdate(BaseModel):
    """The teacher's corrections to the source before generating."""

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    source_text: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100_000)
    ]
    # A photo of a page from a library chapter: the lesson then uses that chapter's ready-made
    # pack. Left out, the link stays as it is; null removes it.
    chapter_id: Annotated[str, StringConstraints(max_length=80)] | None = None
    # With chapter_id: which part of that chapter the page is from.
    chapter_part: Annotated[int, Field(ge=1, le=9)] = 1


class PublishRequest(BaseModel):
    class_id: int


class PublicationOut(BaseModel):
    class_id: int
    label: str
    published_at: datetime


class LessonSummary(BaseModel):
    id: int
    title: str
    board: str
    grade: int
    subject: str
    subject_name: str
    language: Language
    source: Literal["image", "preset"]
    status: LessonStatus
    created_at: datetime
    updated_at: datetime
    published_to: list[PublicationOut]


class LessonOut(LessonSummary):
    chapter_id: str | None
    chapter_part: int
    has_image: bool
    source_text: str
    source_unsure: list[str]
    pack: Pack | None
    report: ValidationReport | None
    generated_by: str | None
    generation_ms: int | None
    approved_at: datetime | None


# --- student: published topics --------------------------------------------------------------

VersionKey = Literal["explore", "step_by_step", "read_and_listen"]


class StudentQuestion(BaseModel):
    """A handout question without its answer or explanation: those are in the teacher key only."""

    q: str
    hints: list[str] = []
    lines: int | None = None
    options: list[str] | None = None


class StudentPathway(BaseModel):
    summary: list[str] | None = None
    big_idea: list[str] | None = None
    words: list[Word] | None = None
    picture: Picture | None = None
    example: Example | None = None
    try_it: list[StudentQuestion] | None = None
    think: list[str] | None = None
    audio: str | None = None


class StudentVersion(BaseModel):
    """One of the three versions, named by the activity, never by the child or the pathway."""

    key: VersionKey
    name: str
    content: StudentPathway


class StudentExitTicket(BaseModel):
    a: list[StudentQuestion]
    b: list[StudentQuestion]


class TopicSummary(BaseModel):
    id: int
    title: str
    subject: str
    subject_name: str
    grade: int
    language: Language
    published_at: datetime
    answered: list[Slip]
    # The library chapter the lesson is a part of, and which part, so a student's lessons can be
    # grouped by chapter. None for a lesson that is not from a library chapter.
    chapter: str | None = None
    chapter_part: int = 1


class TopicOut(TopicSummary):
    board: str
    versions: list[StudentVersion]
    exit_ticket: StudentExitTicket


class ExitAnswersIn(BaseModel):
    answers: Annotated[
        list[Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]],
        Field(min_length=1, max_length=5),
    ]
    # Optional: a child may send the answers without choosing a face.
    feeling: Feeling | None = None


class ExitAnswersSaved(BaseModel):
    slip: Slip
    submitted_at: datetime


# --- teacher: results -----------------------------------------------------------------------


class SlipResult(BaseModel):
    answers: list[str]
    correct: int
    total: int
    feeling: Feeling | None = None
    submitted_at: datetime


class StudentResult(BaseModel):
    """Usernames, and names only where consent is recorded. Teacher screens only."""

    student_id: int
    username: str
    display_name: str | None
    slip_a: SlipResult | None
    slip_b: SlipResult | None


class ClassResults(BaseModel):
    class_id: int
    label: str
    students: list[StudentResult]


class LessonResults(BaseModel):
    lesson_id: int
    title: str
    classes: list[ClassResults]
