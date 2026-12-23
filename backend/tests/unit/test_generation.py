import pytest

from app.providers.base import SourceContent
from app.providers.fake import FakeContentGenerator, FakeTextExtractor, syllables
from app.schemas.pack import Language
from app.services.curriculum import list_chapters, load_library
from app.services.generation import generate_pack, slugify, symbols_for
from app.services.validation import validate_pack


def source(chapter_id: str = "sk-4-maths-2", language: Language = "en") -> SourceContent:
    chapter = next(c for c in load_library() if c.id == chapter_id)
    return SourceContent(
        title=chapter.title,
        subject=chapter.subject_name,
        grade=chapter.grade,
        board=chapter.board,
        language=language,
        text=chapter.text or "",
    )


@pytest.mark.parametrize("chapter_id", [c.id for c in list_chapters(board="Samacheer Kalvi")])
def test_the_fake_pack_for_every_chapter_passes_validation_cleanly(chapter_id: str) -> None:
    result = generate_pack(FakeContentGenerator(), source(chapter_id), lesson_id=1, unsure=[])

    report = validate_pack(result.pack)

    assert report.errors == []
    assert report.warnings == []


@pytest.mark.parametrize("language", ["en", "ta", "hi"])
def test_the_pack_carries_the_lessons_details(language: Language) -> None:
    result = generate_pack(
        FakeContentGenerator(), source(language=language), lesson_id=7, unsure=["blurred line"]
    )
    pack = result.pack

    assert pack.meta.title == "Sharing equally: division"
    assert pack.meta.language == language
    assert pack.meta.slug == "sharing-equally-division"
    assert pack.teacher.unsure == ["blurred line"]
    assert result.elapsed_ms >= 0


def test_exit_tickets_are_generated_once_for_every_pathway() -> None:
    pack = generate_pack(FakeContentGenerator(), source(), lesson_id=1, unsure=[]).pack

    assert len(pack.exit_ticket.a) == len(pack.exit_ticket.b) == 2


def test_the_symbol_mapping_changes_from_lesson_to_lesson() -> None:
    mappings = {tuple(symbols_for(lesson_id).model_dump().values()) for lesson_id in range(6)}

    assert len(mappings) == 6
    for mapping in mappings:
        assert len(set(mapping)) == 3


def test_a_title_with_no_latin_letters_gets_a_fallback_slug() -> None:
    assert slugify("பின்னங்கள்", "lesson-12") == "lesson-12"
    assert slugify("  Area & Perimeter!  ", "x") == "area-perimeter"


def test_the_fake_syllable_guide_marks_breaks_with_a_middle_dot() -> None:
    assert syllables("quarter") == "qua·rter"
    assert syllables("sun") == "sun"


def test_the_fake_text_reader_flags_a_part_it_could_not_read() -> None:
    extracted = FakeTextExtractor().extract_text(b"image bytes", "en")

    assert extracted.text
    assert extracted.unsure
