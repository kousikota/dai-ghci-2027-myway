"""Teacher endpoints: the chapter library, and lessons from source to published topic."""

from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse

from app.api.deps import AppProviders, AppSettings, CurrentTeacher, DbSession
from app.config import Settings
from app.schemas.lessons import (
    ChapterOut,
    ChapterPart,
    LessonOut,
    LessonResults,
    LessonSummary,
    LessonUpdate,
    PresetLessonCreate,
    PublishRequest,
)
from app.schemas.pack import Board, Language, Pack
from app.services import lessons
from app.services.curriculum import Subject, list_chapters, text_available
from app.services.ingestion import stored_image
from app.services.pack_library import LANGUAGES, ReadyPart, ready_made_parts

router = APIRouter(prefix="/teacher", tags=["lessons"])

Grade = Annotated[int, Query(ge=3, le=6)]


def _packs_dirs(settings: Settings) -> tuple[Path, ...]:
    """Where ready-made packs are looked for: the team's own first, then the sample packs."""
    return (Path(settings.packs_dir), Path(settings.sample_packs_dir))


@router.get("/chapters")
def get_chapters(
    _teacher: CurrentTeacher,
    settings: AppSettings,
    board: Board | None = None,
    grade: Grade | None = None,
    subject: Subject | None = None,
) -> list[ChapterOut]:
    """Preset chapters in book order, filtered by any of board, grade and subject."""
    textbooks_dir, packs_dir = Path(settings.textbooks_dir), _packs_dirs(settings)
    prepared = {
        c.id: ready_made_parts(packs_dir, c.id) for c in list_chapters(board, grade, subject)
    }
    return [
        ChapterOut(
            id=chapter.id,
            board=chapter.board,
            grade=chapter.grade,
            subject=chapter.subject,
            subject_name=chapter.subject_name,
            title=chapter.title,
            book=chapter.book,
            number=chapter.number,
            source_url=chapter.source_url,
            placeholder=chapter.placeholder,
            text_available=text_available(chapter, textbooks_dir),
            ready_made=_languages(prepared[chapter.id]),
            parts=[
                ChapterPart(part=p.part, name=p.name, covers=p.covers, languages=list(p.languages))
                for p in prepared[chapter.id]
            ],
        )
        for chapter in list_chapters(board, grade, subject)
    ]


def _languages(parts: list[ReadyPart]) -> list[Language]:
    """The languages any part of a chapter is ready in, in the app's language order."""
    return [lang for lang in LANGUAGES if any(lang in part.languages for part in parts)]


@router.get("/lessons")
def get_lessons(teacher: CurrentTeacher, db: DbSession) -> list[LessonSummary]:
    return [lessons.to_summary(lesson) for lesson in lessons.list_lessons(db, teacher)]


@router.post("/lessons/preset", status_code=status.HTTP_201_CREATED)
def create_preset_lesson(
    body: PresetLessonCreate, teacher: CurrentTeacher, db: DbSession, settings: AppSettings
) -> LessonOut:
    lesson = lessons.create_from_chapter(
        db,
        teacher,
        body.chapter_id,
        body.language,
        Path(settings.textbooks_dir),
        part=body.part,
        packs_dir=_packs_dirs(settings),
        ready_made_only=settings.ready_made_only,
    )
    return lessons.to_out(lesson)


@router.post("/lessons/image", status_code=status.HTTP_201_CREATED)
def create_image_lesson(
    teacher: CurrentTeacher,
    db: DbSession,
    settings: AppSettings,
    providers: AppProviders,
    image: Annotated[UploadFile, File()],
    board: Annotated[Board, Form()],
    grade: Annotated[int, Form(ge=3, le=6)],
    subject: Annotated[Subject, Form()],
    language: Annotated[Language, Form()] = "en",
    title: Annotated[str, Form(max_length=200)] = "",
) -> LessonOut:
    """A lesson from a photo. The text read from it comes back for the teacher to correct."""
    max_bytes = settings.max_upload_mb * 1_000_000
    # Read one byte past the limit, so an oversized upload is refused without reading it all.
    data = image.file.read(max_bytes + 1)
    lesson = lessons.create_from_image(
        db,
        teacher,
        providers,
        image=data,
        files_dir=Path(settings.files_dir),
        max_bytes=max_bytes,
        board=board,
        grade=grade,
        subject=subject,
        language=language,
        title=title,
        photos_dir=Path(settings.demo_photos_dir),
    )
    return lessons.to_out(lesson)


@router.get("/lessons/{lesson_id}")
def get_lesson(lesson_id: int, teacher: CurrentTeacher, db: DbSession) -> LessonOut:
    return lessons.to_out(lessons.get_lesson(db, teacher, lesson_id))


@router.get("/lessons/{lesson_id}/image", response_class=FileResponse)
def get_lesson_image(
    lesson_id: int, teacher: CurrentTeacher, db: DbSession, settings: AppSettings
) -> FileResponse:
    """The photo a lesson was made from, for the teacher to compare with the text read from it."""
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    path = stored_image(lesson.image_file, Path(settings.files_dir)) if lesson.image_file else None
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This lesson has no photo.")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private"})


@router.patch("/lessons/{lesson_id}")
def update_lesson_source(
    lesson_id: int, body: LessonUpdate, teacher: CurrentTeacher, db: DbSession
) -> LessonOut:
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    if "chapter_id" not in body.model_fields_set:
        return lessons.to_out(lessons.update_source(db, lesson, body.title, body.source_text))
    return lessons.to_out(
        lessons.update_source(
            db,
            lesson,
            body.title,
            body.source_text,
            chapter_id=body.chapter_id,
            chapter_part=body.chapter_part,
        )
    )


@router.post("/lessons/{lesson_id}/generate")
def generate_lesson(
    lesson_id: int,
    teacher: CurrentTeacher,
    db: DbSession,
    providers: AppProviders,
    settings: AppSettings,
) -> LessonOut:
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    generated = lessons.generate(
        db,
        lesson,
        providers,
        packs_dir=_packs_dirs(settings),
        ready_made_only=settings.ready_made_only,
        photos_dir=Path(settings.demo_photos_dir),
        files_dir=Path(settings.files_dir),
    )
    return lessons.to_out(generated)


@router.put("/lessons/{lesson_id}/pack")
def save_lesson_pack(
    lesson_id: int, pack: Pack, teacher: CurrentTeacher, db: DbSession
) -> LessonOut:
    """Save the teacher's edits to the whole pack. Approval is needed again afterwards."""
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    return lessons.to_out(lessons.save_pack(db, lesson, pack))


@router.post("/lessons/{lesson_id}/approve")
def approve_lesson(lesson_id: int, teacher: CurrentTeacher, db: DbSession) -> LessonOut:
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    return lessons.to_out(lessons.approve(db, lesson))


@router.post("/lessons/{lesson_id}/publish")
def publish_lesson(
    lesson_id: int, body: PublishRequest, teacher: CurrentTeacher, db: DbSession
) -> LessonOut:
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    return lessons.to_out(lessons.publish(db, teacher, lesson, body.class_id))


@router.delete("/lessons/{lesson_id}/publish/{class_id}")
def unshare_lesson(
    lesson_id: int, class_id: int, teacher: CurrentTeacher, db: DbSession
) -> LessonOut:
    """Stop sharing the lesson with one class. The students' answers are kept."""
    lesson = lessons.get_lesson(db, teacher, lesson_id)
    return lessons.to_out(lessons.unshare(db, teacher, lesson, class_id))


@router.get("/lessons/{lesson_id}/results")
def get_lesson_results(lesson_id: int, teacher: CurrentTeacher, db: DbSession) -> LessonResults:
    return lessons.results(db, lessons.get_lesson(db, teacher, lesson_id))
