import urllib.request
import zipfile
from pathlib import Path
from typing import Any
from unittest.mock import MagicMock

import pytest
from pypdf import get_configuration
from pypdf.errors import LimitReachedError

from app.library import ncert
from app.library.ncert import (
    BOOKS,
    LARGE_PAGE_FACTOR,
    _dedupe_runs,
    build_index,
    chapter_key,
    clean_text,
    looks_like_pdf,
    page_text,
    pdf_path,
    tidy_title,
    unpack_book,
)


def test_print_production_lines_are_removed() -> None:
    raw = "Chapter 1.indd   3 2/24/2025\nReprint 2026-27\nAsha and Ravi\n12\n\n\n\ncounted goats."

    assert clean_text(raw) == "Asha and Ravi\n\ncounted goats."


def test_headings_drawn_twice_are_read_once() -> None:
    assert _dedupe_runs(["What's in a", "What's in a", "Name?", "Name?"]) == [
        "What's in a",
        "Name?",
    ]


@pytest.mark.parametrize(
    ("raw", "tidy"),
    [
        ("2. Badal and Moti", "Badal and Moti"),
        ("Time Goes OnTime Goes On", "Time Goes On"),
        ("  Fair   Share ", "Fair Share"),
        ("Toy Joy", "Toy Joy"),
    ],
)
def test_titles_are_tidied(raw: str, tidy: str) -> None:
    assert tidy_title(raw) == tidy


class BusyPage:
    """A page whose text pypdf will only read with a larger work cap."""

    def __init__(self, needs: int) -> None:
        self.needs = needs
        self.caps: list[int] = []

    def extract_text(self) -> str:
        cap = get_configuration().stream_parsing_work_maximum_count
        self.caps.append(cap)
        if cap < self.needs:
            raise LimitReachedError("Reached maximum number of tokens per stream.")
        return " A made-up sentence about a map. "


def test_a_busy_page_is_read_again_with_a_larger_fixed_cap() -> None:
    default = get_configuration().stream_parsing_work_maximum_count
    page = BusyPage(needs=default + 1)

    assert page_text(page) == "A made-up sentence about a map."  # type: ignore[arg-type]
    assert page.caps == [default, default * LARGE_PAGE_FACTOR]
    assert get_configuration().stream_parsing_work_maximum_count == default


def test_a_page_past_even_the_larger_cap_is_not_read() -> None:
    page = BusyPage(needs=get_configuration().stream_parsing_work_maximum_count * 100)

    with pytest.raises(LimitReachedError):
        page_text(page)  # type: ignore[arg-type]


def test_a_cut_off_download_is_not_taken_for_a_pdf(tmp_path: Path) -> None:
    complete, cut_off, not_pdf = tmp_path / "a.pdf", tmp_path / "b.pdf", tmp_path / "c.pdf"
    complete.write_bytes(b"%PDF-1.6\n" + b"x" * 5000 + b"\n%%EOF\n")
    cut_off.write_bytes(b"%PDF-1.6\n" + b"x" * 5000)
    not_pdf.write_bytes(b"<html>Service unavailable</html>")

    assert looks_like_pdf(complete)
    assert not looks_like_pdf(cut_off)
    assert not looks_like_pdf(not_pdf)


class FakeServer:
    """Serves byte ranges of one file, failing the requests numbered in `fail_on`."""

    def __init__(self, content: bytes, fail_on: set[int]) -> None:
        self.content, self.fail_on, self.calls = content, fail_on, 0

    def urlopen(self, request: urllib.request.Request, **_options: Any) -> Any:
        self.calls += 1
        if self.calls in self.fail_on:
            raise TimeoutError("The read operation timed out")
        start, end = map(int, request.get_header("Range").removeprefix("bytes=").split("-"))
        end = min(end, len(self.content) - 1)
        response = MagicMock(status=206)
        response.read.return_value = self.content[start : end + 1]
        response.headers = {"Content-Range": f"bytes {start}-{end}/{len(self.content)}"}
        response.__enter__.return_value = response
        return response


def test_a_download_comes_in_pieces_and_survives_dropped_connections(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    content = bytes(range(256)) * 100
    server = FakeServer(content, fail_on={2, 3})
    monkeypatch.setattr(ncert.urllib.request, "urlopen", server.urlopen)
    monkeypatch.setattr(ncert, "PIECE_BYTES", 4096)
    monkeypatch.setattr(ncert.time, "sleep", lambda _seconds: None)
    target = tmp_path / "book.zip"

    ncert.download("https://example.test/book.zip", target)

    assert target.read_bytes() == content
    assert not (tmp_path / "book.zip.part").exists()


def test_a_download_that_keeps_failing_leaves_only_the_partial_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    server = FakeServer(b"x" * 10_000, fail_on=set(range(2, 100)))
    monkeypatch.setattr(ncert.urllib.request, "urlopen", server.urlopen)
    monkeypatch.setattr(ncert, "PIECE_BYTES", 4096)
    monkeypatch.setattr(ncert.time, "sleep", lambda _seconds: None)
    target = tmp_path / "book.zip"

    with pytest.raises(TimeoutError):
        ncert.download("https://example.test/book.zip", target)

    assert not target.exists()
    assert (tmp_path / "book.zip.part").stat().st_size == 4096  # resumes from here next time


def test_chapter_pdfs_are_taken_from_the_book_zip(tmp_path: Path) -> None:
    book = BOOKS[0]
    archive = tmp_path / "book.zip"
    with zipfile.ZipFile(archive, "w") as bundle:
        bundle.writestr(f"{book.code}dd/{chapter_key(book, 1)}.pdf", b"%PDF-1 chapter one")
        bundle.writestr(f"{book.code}dd/{book.code}ps.pdf", b"%PDF-1 contents")

    unpack_book(book, archive, tmp_path)

    assert pdf_path(tmp_path, chapter_key(book, 1)).read_bytes() == b"%PDF-1 chapter one"
    assert not pdf_path(tmp_path, f"{book.code}ps").exists()


def test_the_index_holds_facts_about_chapters_but_never_their_text(tmp_path: Path) -> None:
    entries = build_index(tmp_path)  # no PDFs downloaded: titles fall back to "Chapter n"

    assert len(entries) == sum(book.chapters for book in BOOKS)
    first = entries[0]
    assert first["id"] == f"ncert-{chapter_key(BOOKS[0], 1)}"
    assert first["title"] == "Chapter 1"
    assert set(first) == {
        "id",
        "board",
        "grade",
        "subject",
        "book",
        "number",
        "title",
        "source_url",
        "text_file",
    }


def test_one_class_can_be_chosen_for_a_shorter_download() -> None:
    assert ncert.books_for(None) == BOOKS
    assert {b.grade for b in ncert.books_for([4])} == {4}
    assert {b.grade for b in ncert.books_for([4, 6])} == {4, 6}
