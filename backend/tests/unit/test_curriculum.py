from collections import Counter
from itertools import product
from pathlib import Path

from app.library.ncert import BOOKS, PDF_URL
from app.services.curriculum import (
    chapter_text,
    get_chapter,
    list_chapters,
    load_library,
    text_available,
)
from app.services.validation import LEAK


def test_every_ncert_chapter_of_every_book_is_listed_in_order() -> None:
    for book in BOOKS:
        listed = list_chapters(board="NCERT", grade=book.grade)
        chapters = [c for c in listed if c.book == book.title]

        assert [c.number for c in chapters] == list(range(1, book.chapters + 1)), book.code
        assert chapters[0].source_url == PDF_URL.format(code=book.code, chapter=1)
        assert all(c.subject == book.subject and not c.placeholder for c in chapters)
        assert all(c.title.strip() for c in chapters)


def test_ncert_subjects_follow_the_board() -> None:
    subjects = {(c.grade, c.subject) for c in list_chapters(board="NCERT")}

    for grade in (3, 4, 5):
        assert {s for g, s in subjects if g == grade} == {"maths", "english", "evs"}
    assert {s for g, s in subjects if g == 6} == {"maths", "english", "science", "social"}


def test_samacheer_kalvi_has_three_placeholder_chapters_per_subject() -> None:
    chapters = list_chapters(board="Samacheer Kalvi")
    counts = Counter((c.grade, c.subject) for c in chapters)

    for key in product((3, 4, 5, 6), ("maths", "english", "science", "social")):
        assert counts[key] == 3, key
    assert all(c.placeholder and c.text for c in chapters)


def test_chapter_ids_are_unique() -> None:
    chapters = load_library()

    assert len({c.id for c in chapters}) == len(chapters)


def test_placeholder_text_has_no_words_that_would_reveal_a_pathway() -> None:
    for chapter in list_chapters(board="Samacheer Kalvi"):
        assert not LEAK.search(f"{chapter.title} {chapter.text}"), chapter.id


def test_subject_names_follow_the_board() -> None:
    evs = get_chapter("ncert-ceev101")
    science = get_chapter("ncert-fecu101")

    assert evs and evs.subject_name == "The World Around Us"
    assert science and science.subject_name == "Science"


def test_placeholder_text_is_built_in(tmp_path: Path) -> None:
    chapter = get_chapter("sk-4-maths-1")

    assert chapter is not None
    assert text_available(chapter, tmp_path)
    assert chapter_text(chapter, tmp_path) == chapter.text


def test_ncert_text_comes_from_the_download_folder(tmp_path: Path) -> None:
    chapter = get_chapter("ncert-cemm101")
    assert chapter is not None and chapter.text_file

    assert not text_available(chapter, tmp_path)
    assert chapter_text(chapter, tmp_path) is None

    (tmp_path / chapter.text_file).parent.mkdir(parents=True)
    (tmp_path / chapter.text_file).write_text("Asha and Ravi count the goats.", encoding="utf-8")

    assert text_available(chapter, tmp_path)
    assert chapter_text(chapter, tmp_path) == "Asha and Ravi count the goats."


def test_a_text_file_outside_the_download_folder_is_never_read(tmp_path: Path) -> None:
    chapter = get_chapter("ncert-cemm101")
    assert chapter is not None
    outside = tmp_path / "secret.txt"
    outside.write_text("not a chapter", encoding="utf-8")
    sneaky = chapter.model_copy(update={"text_file": "../secret.txt"})

    assert chapter_text(sneaky, tmp_path / "textbooks") is None


def test_an_unknown_chapter_is_none() -> None:
    assert get_chapter("ncert-zzzz101") is None
