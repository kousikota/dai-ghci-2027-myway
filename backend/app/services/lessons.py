"""Lessons from source to class: create, generate, edit, approve, publish, answer, results.

Every function that takes a teacher or a student only ever sees that person's own lessons, classes
or topics; anything else is reported as "not found", so ids of other people's data leak nothing.
"""

import time
from pathlib import Path
from typing import cast, get_args

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.providers.base import Providers, SourceContent
from app.schemas.lessons import (
    ClassResults,
    Feeling,
    LessonOut,
    LessonResults,
    LessonStatus,
    LessonSummary,
    PublicationOut,
    Slip,
    SlipResult,
    StudentExitTicket,
    StudentPathway,
    StudentQuestion,
    StudentResult,
    StudentVersion,
    TopicOut,
    TopicSummary,
    VersionKey,
)
from app.schemas.pack import Board, ExitQuestion, Language, Pack, PathwayKey
from app.services.curriculum import Subject, chapter_text, get_chapter, subject_name
from app.services.generation import generate_pack, symbols_for
from app.services.ingestion import clean_image, store_image, stored_image
from app.services.pack_library import (
    DamagedPack,
    PackDirs,
    ready_made_pack,
    ready_made_parts,
)
from app.services.photo_library import find_photo, photo_pack
from app.services.validation import ValidationReport, validate_pack
from app.storage.db import utcnow
from app.storage.models import (
    ExitTicketAnswer,
    Lesson,
    Publication,
    SchoolClass,
    Student,
    Teacher,
)

# Student screens name each version by the activity (SKILL.md section 1).
VERSIONS: tuple[tuple[PathwayKey, VersionKey, str], ...] = (
    ("curiosity", "explore", "Explore more"),
    ("scaffolded", "step_by_step", "Step by step"),
    ("accessible", "read_and_listen", "Read and listen"),
)


class LessonError(Exception):
    """Base class; each subclass maps to one HTTP status in app/main.py."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class NotFound(LessonError):
    pass


class Conflict(LessonError):
    pass


class Invalid(LessonError):
    pass


# --- creating ------------------------------------------------------------------------------


LANGUAGE_NAMES: dict[Language, str] = {"en": "English", "ta": "Tamil", "hi": "Hindi"}


def create_from_chapter(
    db: Session,
    teacher: Teacher,
    chapter_id: str,
    language: Language,
    textbooks_dir: Path,
    *,
    part: int = 1,
    packs_dir: PackDirs | None = None,
    ready_made_only: bool = False,
) -> Lesson:
    """A draft lesson from a library chapter, for one of its parts.

    A lesson teaches one part of a chapter, so its title names the part when the part has a
    prepared pack (packs_dir). With ready_made_only (the demo), a part without a pack in that
    language is refused here, so no draft is left behind that could never be made.
    """
    chapter = get_chapter(chapter_id)
    if chapter is None:
        raise NotFound("That chapter is not in the library.")
    prepared = {p.part: p for p in ready_made_parts(packs_dir, chapter.id)} if packs_dir else {}
    ready = prepared.get(part)
    if part != 1 and ready is None:
        raise NotFound("That part of the chapter is not in the library.")
    if ready_made_only and (ready is None or language not in ready.languages):
        raise Conflict(
            f"There is no content prepared for this chapter in {LANGUAGE_NAMES[language]} yet. "
            "For the demo, choose a chapter marked (ready), in a language it is ready in."
        )
    text = chapter_text(chapter, textbooks_dir)
    if text is None:
        raise Conflict(
            "This chapter's text has not been downloaded on this server yet. "
            "Run `npm run textbooks` once, then try again."
        )
    lesson = Lesson(
        teacher_id=teacher.id,
        source="preset",
        chapter_id=chapter.id,
        chapter_part=part,
        title=_part_title(chapter.title, ready.name if ready else ""),
        board=chapter.board,
        grade=chapter.grade,
        subject=chapter.subject,
        language=language,
        source_text=text,
        source_unsure=[],
    )
    db.add(lesson)
    db.commit()
    return lesson


def _part_title(chapter_title: str, part_name: str) -> str:
    """ "Equal Groups: Groups and tens": the chapter, then the part of it the lesson teaches."""
    if not part_name or part_name.casefold() == chapter_title.casefold():
        return chapter_title
    return f"{chapter_title}: {part_name}"[:200]


def create_from_image(
    db: Session,
    teacher: Teacher,
    providers: Providers,
    *,
    image: bytes,
    files_dir: Path,
    max_bytes: int,
    board: Board,
    grade: int,
    subject: Subject,
    language: Language,
    title: str,
    photos_dir: Path | None = None,
) -> Lesson:
    """A draft lesson from a photo, with the text read from it for the teacher to check.

    A photo from the demo's known photos (photos_dir) brings its prepared text and title. When
    its page is from a library chapter, the lesson is linked to that chapter and takes the
    chapter's board, class and subject, whatever was chosen on the form: the page is known.
    """
    try:
        jpeg = clean_image(image, max_bytes)
    except ValueError as error:
        raise Invalid(str(error)) from error
    known = find_photo(jpeg, photos_dir) if photos_dir is not None else None
    chapter = get_chapter(known.chapter_id) if known and known.chapter_id else None
    if known is not None:
        text, unsure, known_title = known.text, list(known.unsure), known.title
    else:
        extracted = providers.extraction.extract_text(jpeg, language)
        text, unsure, known_title = extracted.text, list(extracted.unsure), ""
    lesson = Lesson(
        teacher_id=teacher.id,
        source="image",
        image_file=store_image(jpeg, files_dir),
        chapter_id=chapter.id if chapter else None,
        chapter_part=known.part if known and chapter else 1,
        title=title.strip() or known_title or "Untitled lesson",
        board=chapter.board if chapter else board,
        grade=chapter.grade if chapter else grade,
        subject=chapter.subject if chapter else subject,
        language=language,
        source_text=text,
        source_unsure=unsure,
    )
    db.add(lesson)
    db.commit()
    return lesson


# --- teacher: one lesson -------------------------------------------------------------------


def list_lessons(db: Session, teacher: Teacher) -> list[Lesson]:
    query = select(Lesson).where(Lesson.teacher_id == teacher.id).order_by(Lesson.id.desc())
    return list(db.scalars(query))


def get_lesson(db: Session, teacher: Teacher, lesson_id: int) -> Lesson:
    lesson = db.get(Lesson, lesson_id)
    if lesson is None or lesson.teacher_id != teacher.id:
        raise NotFound("Lesson not found.")
    return lesson


def _not_published(lesson: Lesson, action: str) -> None:
    if lesson.status == "published":
        raise Conflict(f"This lesson is already published, so it can't be {action}.")


_KEEP = object()


def update_source(
    db: Session,
    lesson: Lesson,
    title: str,
    source_text: str,
    chapter_id: str | None | object = _KEEP,
    chapter_part: int = 1,
) -> Lesson:
    """The teacher's corrections, and for a photo, the library chapter (and the part of it) its
    page comes from."""
    if lesson.status not in ("draft", "generated"):
        raise Conflict("The source can be changed only before the lesson is approved.")
    if chapter_id is not _KEEP and (chapter_id, chapter_part) != (
        lesson.chapter_id,
        lesson.chapter_part,
    ):
        lesson.chapter_id = _photo_chapter(lesson, cast(str | None, chapter_id))
        lesson.chapter_part = chapter_part if lesson.chapter_id else 1
    lesson.title = title
    lesson.source_text = source_text
    db.commit()
    return lesson


def _photo_chapter(lesson: Lesson, chapter_id: str | None) -> str | None:
    """Check a library chapter for a photo: it must match the lesson's board, class and subject."""
    if lesson.source != "image":
        raise Conflict("Only a lesson from a photo can be linked to a chapter.")
    if chapter_id is None:
        return None
    chapter = get_chapter(chapter_id)
    if chapter is None:
        raise NotFound("That chapter is not in the library.")
    if (chapter.board, chapter.grade, chapter.subject) != (
        lesson.board,
        lesson.grade,
        lesson.subject,
    ):
        raise Invalid("Choose a chapter for this lesson's board, class and subject.")
    return chapter.id


def _subject_name(lesson: Lesson) -> str:
    return subject_name(cast(Subject, lesson.subject))


def source_content(lesson: Lesson) -> SourceContent:
    return SourceContent(
        title=lesson.title,
        subject=_subject_name(lesson),
        grade=lesson.grade,
        board=lesson.board,
        language=cast(Language, lesson.language),
        text=lesson.source_text,
    )


READY_MADE = "ready-made"


def _ready_made(
    lesson: Lesson, packs_dir: PackDirs, photos_dir: Path | None, files_dir: Path | None
) -> Pack | None:
    """The pack prepared for the lesson: its chapter's, or, for a photo that is not from a
    chapter, the one prepared for that photo (found again by the look of the stored photo)."""
    language = cast(Language, lesson.language)
    try:
        if lesson.chapter_id is not None:
            return ready_made_pack(packs_dir, lesson.chapter_id, language, lesson.chapter_part)
        if lesson.image_file is None or photos_dir is None or files_dir is None:
            return None
        stored = stored_image(lesson.image_file, files_dir)
        known = find_photo(stored.read_bytes(), photos_dir) if stored else None
        return photo_pack(known, photos_dir, language) if known else None
    except DamagedPack as error:
        raise Conflict(
            f"The ready-made pack for this lesson could not be read ({error}). "
            "Make it again, then try again."
        ) from error


def generate(
    db: Session,
    lesson: Lesson,
    providers: Providers,
    *,
    packs_dir: PackDirs,
    ready_made_only: bool = False,
    photos_dir: Path | None = None,
    files_dir: Path | None = None,
) -> Lesson:
    """Make (or remake) the draft pack. A new draft always needs a fresh approval.

    A chapter's ready-made pack is used when there is one. Otherwise the configured provider
    writes it, unless the server takes ready-made packs only (the demo).
    """
    _not_published(lesson, "regenerated")
    started = time.perf_counter()
    stored = _ready_made(lesson, packs_dir, photos_dir, files_dir)
    if stored is not None:
        # A new symbol order per lesson, as for generated packs.
        pack = stored.model_copy(update={"symbols": symbols_for(lesson.id)})
        generated_by = READY_MADE
        elapsed_ms = round((time.perf_counter() - started) * 1000)
    elif ready_made_only and lesson.source == "image" and lesson.chapter_id is None:
        raise Conflict(
            "Content for photos is prepared ahead of time for the demo, and there is none for "
            "this photo yet. If the page is from a chapter marked (ready), choose that chapter."
        )
    elif ready_made_only:
        raise Conflict(
            "There is no ready-made pack for this lesson in this language yet. "
            "Choose a chapter that has one."
        )
    else:
        result = generate_pack(
            providers.generation,
            source_content(lesson),
            lesson_id=lesson.id,
            unsure=lesson.source_unsure,
        )
        pack, generated_by, elapsed_ms = result.pack, providers.generation.name, result.elapsed_ms
    lesson.pack = pack.model_dump(mode="json", exclude_none=True)
    lesson.generated_by = generated_by
    lesson.generation_ms = elapsed_ms
    lesson.status = "generated"
    lesson.approved_at = None
    db.commit()
    return lesson


def load_pack(lesson: Lesson) -> Pack | None:
    return Pack.model_validate(lesson.pack) if lesson.pack is not None else None


def save_pack(db: Session, lesson: Lesson, pack: Pack) -> Lesson:
    """The teacher's edits. Saved even with errors, so work is never lost; approval checks."""
    _not_published(lesson, "edited")
    if lesson.pack is None:
        raise Conflict("Generate the lesson before editing it.")
    lesson.pack = pack.model_dump(mode="json", exclude_none=True)
    lesson.status = "generated"
    lesson.approved_at = None
    db.commit()
    return lesson


def approve(db: Session, lesson: Lesson) -> Lesson:
    if lesson.status in ("approved", "published"):
        return lesson
    pack = load_pack(lesson)
    if pack is None:
        raise Conflict("Generate the lesson before approving it.")
    report = validate_pack(pack)
    if not report.ok:
        problems = " ".join(issue.message for issue in report.errors)
        raise Invalid(f"Fix these before approving: {problems}")
    lesson.status = "approved"
    lesson.approved_at = utcnow()
    db.commit()
    return lesson


def publish(db: Session, teacher: Teacher, lesson: Lesson, class_id: int) -> Lesson:
    """Give the lesson to a class. Publishing approves it too, after the same checks: the teacher
    has reviewed it on the lesson page, and Publish is their approval (plan, 5.4). A lesson goes
    only to sections of its own class number: a Class 5 lesson to 5A or 5B, never to 4A."""
    school_class = db.get(SchoolClass, class_id)
    if school_class is None or school_class.teacher_id != teacher.id:
        raise NotFound("Class not found.")
    if school_class.grade != lesson.grade:
        raise Invalid(
            f"This lesson is for Class {lesson.grade}, so it cannot be shared with class "
            f"{school_class.label}."
        )
    if lesson.status == "draft":
        raise Conflict("Make the lesson's content before publishing it.")
    approve(db, lesson)
    if not any(p.class_id == class_id for p in lesson.publications):
        lesson.publications.append(Publication(class_id=class_id))
    lesson.status = "published"
    db.commit()
    return lesson


def unshare(db: Session, teacher: Teacher, lesson: Lesson, class_id: int) -> Lesson:
    """Stop sharing the lesson with a class: its students no longer see it. Their exit-ticket
    answers are kept, and show again if the lesson is shared with the class again. Once no class
    has the lesson, it is approved but not published, and can be changed again."""
    school_class = db.get(SchoolClass, class_id)
    if school_class is None or school_class.teacher_id != teacher.id:
        raise NotFound("Class not found.")
    publication = next((p for p in lesson.publications if p.class_id == class_id), None)
    if publication is None:
        raise NotFound(f"This lesson is not shared with class {school_class.label}.")
    lesson.publications.remove(publication)
    if not lesson.publications:
        lesson.status = "approved"
    db.commit()
    return lesson


# --- teacher: output -----------------------------------------------------------------------


def _summary_fields(lesson: Lesson) -> dict[str, object]:
    return {
        "id": lesson.id,
        "title": lesson.title,
        "board": lesson.board,
        "grade": lesson.grade,
        "subject": lesson.subject,
        "subject_name": _subject_name(lesson),
        "language": lesson.language,
        "source": lesson.source,
        "status": cast(LessonStatus, lesson.status),
        "created_at": lesson.created_at,
        "updated_at": lesson.updated_at,
        "published_to": [
            PublicationOut(
                class_id=p.class_id, label=p.school_class.label, published_at=p.published_at
            )
            for p in sorted(lesson.publications, key=lambda p: p.school_class.label)
        ],
    }


def to_summary(lesson: Lesson) -> LessonSummary:
    return LessonSummary.model_validate(_summary_fields(lesson))


def to_out(lesson: Lesson) -> LessonOut:
    pack = load_pack(lesson)
    report: ValidationReport | None = validate_pack(pack) if pack else None
    return LessonOut.model_validate(
        {
            **_summary_fields(lesson),
            "chapter_id": lesson.chapter_id,
            "chapter_part": lesson.chapter_part,
            "has_image": lesson.image_file is not None,
            "source_text": lesson.source_text,
            "source_unsure": lesson.source_unsure,
            "pack": pack,
            "report": report,
            "generated_by": lesson.generated_by,
            "generation_ms": lesson.generation_ms,
            "approved_at": lesson.approved_at,
        }
    )


# --- student: published topics -------------------------------------------------------------


def _student_publications(db: Session, student: Student) -> list[Publication]:
    query = (
        select(Publication)
        .where(Publication.class_id == student.class_id)
        .order_by(Publication.published_at.desc(), Publication.id.desc())
    )
    return list(db.scalars(query))


def _answered(db: Session, student: Student, lesson_id: int) -> list[Slip]:
    query = select(ExitTicketAnswer.slip).where(
        ExitTicketAnswer.student_id == student.id, ExitTicketAnswer.lesson_id == lesson_id
    )
    return sorted(cast(Slip, slip) for slip in db.scalars(query))


def _topic_fields(db: Session, student: Student, publication: Publication) -> dict[str, object]:
    lesson = publication.lesson
    chapter = get_chapter(lesson.chapter_id) if lesson.chapter_id else None
    title, chapter_name = lesson.title, chapter.title if chapter else None
    # The library names chapters in English, and so does the teacher's list. A child reading a
    # Tamil or Hindi lesson sees the names its own content carries. A photo lesson keeps the
    # title its teacher typed.
    meta = (lesson.pack or {}).get("meta") or {}
    if lesson.language != "en" and lesson.source == "preset" and meta.get("title"):
        title = str(meta["title"])
        chapter_name = str(meta.get("chapter") or chapter_name or "") or None
    return {
        "id": lesson.id,
        "title": title,
        "chapter": chapter_name,
        "chapter_part": lesson.chapter_part,
        "subject": lesson.subject,
        "subject_name": _subject_name(lesson),
        "grade": lesson.grade,
        "language": lesson.language,
        "published_at": publication.published_at,
        "answered": _answered(db, student, lesson.id),
    }


def list_topics(db: Session, student: Student) -> list[TopicSummary]:
    return [
        TopicSummary.model_validate(_topic_fields(db, student, publication))
        for publication in _student_publications(db, student)
    ]


def _student_publication(db: Session, student: Student, lesson_id: int) -> Publication:
    publication = db.scalar(
        select(Publication).where(
            Publication.lesson_id == lesson_id, Publication.class_id == student.class_id
        )
    )
    if publication is None:
        raise NotFound("Topic not found.")
    return publication


def _without_answers(questions: list[ExitQuestion]) -> list[StudentQuestion]:
    return [StudentQuestion(q=q.q, options=q.options) for q in questions]


def get_topic(db: Session, student: Student, lesson_id: int) -> TopicOut:
    """The student's view: no answers, no teacher notes, no symbol mapping, no pathway names."""
    publication = _student_publication(db, student, lesson_id)
    pack = load_pack(publication.lesson)
    assert pack is not None  # only approved lessons can be published
    versions = []
    for pathway_key, version_key, name in VERSIONS:
        pathway = getattr(pack.tiers, pathway_key)
        content = pathway.model_dump(exclude_none=True)
        for question in content.get("try_it", []):
            question.pop("answer", None)
            question.pop("explanation", None)
        versions.append(
            StudentVersion(
                key=version_key, name=name, content=StudentPathway.model_validate(content)
            )
        )
    return TopicOut.model_validate(
        {
            **_topic_fields(db, student, publication),
            "board": publication.lesson.board,
            "versions": versions,
            "exit_ticket": StudentExitTicket(
                a=_without_answers(pack.exit_ticket.a), b=_without_answers(pack.exit_ticket.b)
            ),
        }
    )


def _same_answer(given: str, expected: str) -> bool:
    return given.strip().casefold() == expected.strip().casefold()


def submit_answers(
    db: Session,
    student: Student,
    lesson_id: int,
    slip: Slip,
    answers: list[str],
    feeling: Feeling | None = None,
) -> ExitTicketAnswer:
    publication = _student_publication(db, student, lesson_id)
    pack = load_pack(publication.lesson)
    assert pack is not None
    questions = getattr(pack.exit_ticket, slip)
    if len(answers) != len(questions):
        raise Invalid(f"Answer all {len(questions)} questions on slip {slip.upper()}.")
    if slip in _answered(db, student, lesson_id):
        raise Conflict(f"You have already answered slip {slip.upper()}.")
    correct = sum(_same_answer(a, q.answer) for a, q in zip(answers, questions, strict=True))
    record = ExitTicketAnswer(
        student_id=student.id,
        lesson_id=lesson_id,
        slip=slip,
        answers=answers,
        correct=correct,
        feeling=feeling,
    )
    db.add(record)
    db.commit()
    return record


# --- teacher: results ----------------------------------------------------------------------


def results(db: Session, lesson: Lesson) -> LessonResults:
    pack = load_pack(lesson)
    totals = {slip: len(getattr(pack.exit_ticket, slip)) if pack else 0 for slip in get_args(Slip)}
    records = db.scalars(select(ExitTicketAnswer).where(ExitTicketAnswer.lesson_id == lesson.id))
    by_student: dict[tuple[int, str], ExitTicketAnswer] = {
        (r.student_id, r.slip): r for r in records
    }

    def slip_result(student_id: int, slip: str) -> SlipResult | None:
        record = by_student.get((student_id, slip))
        if record is None:
            return None
        return SlipResult(
            answers=record.answers,
            correct=record.correct,
            total=totals[slip],
            feeling=cast("Feeling | None", record.feeling),
            submitted_at=record.submitted_at,
        )

    classes = []
    for publication in sorted(lesson.publications, key=lambda p: p.school_class.label):
        school_class = publication.school_class
        classes.append(
            ClassResults(
                class_id=school_class.id,
                label=school_class.label,
                students=[
                    StudentResult(
                        student_id=s.id,
                        username=s.username,
                        display_name=s.display_name if s.name_consent else None,
                        slip_a=slip_result(s.id, "a"),
                        slip_b=slip_result(s.id, "b"),
                    )
                    for s in school_class.students
                ],
            )
        )
    return LessonResults(lesson_id=lesson.id, title=lesson.title, classes=classes)
