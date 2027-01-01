"""NCERT textbooks for classes 3-6, English editions: the catalogue and a one-time download.

    python -m app.library.ncert                  # download missing books, extract chapter text
    python -m app.library.ncert --class 4        # one class only (repeat --class for more)
    python -m app.library.ncert --force          # extract the text again from the stored PDFs
    python -m app.library.ncert --write-index    # also rewrite the committed chapter list

The PDFs and their text are saved in settings.textbooks_dir (backend/data/textbooks by default),
which git ignores. NCERT's books say "All rights reserved ... no part may be reproduced, stored in
a retrieval system ... without the prior permission of the publisher", so the text stays on the
team's own machines and is never committed or shared. Ask NCERT's Publication Division for
permission before any public use.

Book codes come from https://ncert.nic.in/textbook.php. Each book is downloaded as one zip
(https://ncert.nic.in/textbook/pdf/cemm1dd.zip) holding a PDF per chapter (cemm101.pdf, ...).
NCERT's server often stalls or drops connections, so the zip is fetched in small pieces, each
retried on its own, and a stopped download resumes where it left off.

Only English text extracts cleanly. The Tamil and Hindi editions' PDFs use fonts that scramble the
letters when read as text, so those need OCR (see the M3 provider comparison).
"""

import argparse
import http.client
import json
import math
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
import zipfile
from dataclasses import dataclass
from pathlib import Path

import truststore
from pypdf import PageObject, PdfReader, apply_configuration, get_configuration
from pypdf.errors import LimitReachedError

from app.config import get_settings

PDF_URL = "https://ncert.nic.in/textbook/pdf/{code}{chapter:02d}.pdf"
BOOK_ZIP_URL = "https://ncert.nic.in/textbook/pdf/{code}dd.zip"
INDEX_FILE = Path(__file__).resolve().parent / "ncert_chapters.json"
USER_AGENT = "MyWay-prototype/0.1 (one-time textbook download)"
# Small pieces: long transfers from NCERT often stall partway.
PIECE_BYTES = 1024 * 1024


@dataclass(frozen=True)
class Book:
    code: str
    grade: int
    subject: str  # a key from app.services.curriculum.SUBJECT_NAMES
    title: str
    chapters: int


# English editions only. Subjects follow NCERT: classes 3-5 have one book, "The World Around Us",
# in place of separate Science and Social Science.
BOOKS: tuple[Book, ...] = (
    Book("cemm1", 3, "maths", "Maths Mela", 14),
    Book("cesa1", 3, "english", "Santoor", 12),
    Book("ceev1", 3, "evs", "Our Wondrous World", 12),
    Book("demm1", 4, "maths", "Math-Mela", 14),
    Book("desa1", 4, "english", "Santoor", 12),
    Book("deev1", 4, "evs", "Our Wondrous World", 10),
    Book("eemm1", 5, "maths", "Math-Mela", 15),
    Book("eesa1", 5, "english", "Santoor", 10),
    Book("eeev1", 5, "evs", "Our Wondrous World", 10),
    Book("fegp1", 6, "maths", "Ganita Prakash", 10),
    Book("fepr1", 6, "english", "Poorvi", 5),
    Book("fecu1", 6, "science", "Curiosity", 12),
    Book("fees1", 6, "social", "Exploring Society: India and Beyond", 14),
)


def chapter_key(book: Book, chapter: int) -> str:
    return f"{book.code}{chapter:02d}"


def pdf_path(root: Path, key: str) -> Path:
    return root / "ncert" / "pdf" / f"{key}.pdf"


def text_path(root: Path, key: str) -> Path:
    return root / "ncert" / "text" / f"{key}.txt"


# --- downloading ---------------------------------------------------------------------------


class IncompleteDownload(OSError):
    pass


# Some of NCERT's servers send an incomplete certificate chain. The operating system's certificate
# store can complete it (Windows fetches the missing certificate); Python's own check cannot. So
# certificates are checked with the system store: still fully verified, never switched off.
_TLS = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)


def _get(url: str, start: int, end: int) -> tuple[bytes, int]:
    """Bytes start..end of url, and the file's total size."""
    request = urllib.request.Request(
        url, headers={"User-Agent": USER_AGENT, "Range": f"bytes={start}-{end}"}
    )
    with urllib.request.urlopen(request, timeout=30, context=_TLS) as response:
        data: bytes = response.read()
        content_range = response.headers.get("Content-Range") or ""
    match = re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)", content_range.strip())
    if response.status != 206 or not match or int(match.group(1)) != start:
        raise IncompleteDownload(f"the server did not send the requested piece ({content_range})")
    if len(data) != int(match.group(2)) - start + 1:
        raise IncompleteDownload(f"piece cut off at {len(data)} bytes")
    return data, int(match.group(3))


def download(url: str, target: Path, attempts: int = 20) -> None:
    """Save url to target piece by piece. Resumes a stopped download; keeps only complete files."""
    target.parent.mkdir(parents=True, exist_ok=True)
    partial = target.with_name(target.name + ".part")
    total: int | None = None
    failures = 0
    while total is None or partial.stat().st_size < total:
        start = partial.stat().st_size if partial.exists() else 0
        try:
            data, total = _get(url, start, start + PIECE_BYTES - 1)
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError) as error:
            failures += 1
            if failures >= attempts:
                raise
            print(f"    retry after: {error}", file=sys.stderr)
            time.sleep(min(5 * failures, 30))
            continue
        failures = 0
        with partial.open("ab") as f:
            f.write(data)
        print(f"    {partial.stat().st_size * 100 // total}%")
    partial.replace(target)


def looks_like_pdf(path: Path) -> bool:
    """A complete PDF starts with %PDF and has an end-of-file marker near its end."""
    with path.open("rb") as f:
        if f.read(5) != b"%PDF-":
            return False
        f.seek(max(0, path.stat().st_size - 2048))
        return b"%%EOF" in f.read()


def unpack_book(book: Book, archive: Path, root: Path) -> None:
    """Copy the chapter PDFs out of a book's zip (it also holds the cover and contents)."""
    wanted = {f"{chapter_key(book, n)}.pdf" for n in range(1, book.chapters + 1)}
    with zipfile.ZipFile(archive) as bundle:
        for member in bundle.infolist():
            name = Path(member.filename).name.lower()
            if name in wanted:
                target = pdf_path(root, name.removesuffix(".pdf"))
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(bundle.read(member))


# --- reading the PDFs ----------------------------------------------------------------------

FOOTER = re.compile(r"\.indd\b|^\s*Reprint\s+\d{4}-\d{2}\s*$", re.IGNORECASE)


def clean_text(text: str) -> str:
    """Drop print-production lines (file names, reprint footers, page numbers), extra blanks."""
    lines = [
        line.rstrip()
        for line in text.splitlines()
        if not FOOTER.search(line) and not line.strip().isdigit()
    ]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


# pypdf caps the work it does on one page, to stay safe on hostile files. A few NCERT pages
# (text over a detailed drawing) pass the default cap, so they get one more try with a larger,
# still fixed, cap. Only the official NCERT files are ever read this way.
LARGE_PAGE_FACTOR = 10


def page_text(page: PageObject) -> str:
    try:
        return (page.extract_text() or "").strip()
    except LimitReachedError:
        larger = get_configuration().stream_parsing_work_maximum_count * LARGE_PAGE_FACTOR
        with apply_configuration(stream_parsing_work_maximum_count=larger):
            return (page.extract_text() or "").strip()


def extract_text(pdf: Path) -> str:
    reader = PdfReader(pdf)
    return clean_text("\n\n".join(page_text(page) for page in reader.pages))


def _dedupe_runs(runs: list[str]) -> list[str]:
    """Headings are drawn twice (fill and outline), so each piece of text arrives twice."""
    out: list[str] = []
    for run in runs:
        if not out or out[-1] != run:
            out.append(run)
    return out


# Titles the PDF layout hides from chapter_title, checked by hand against the books.
TITLE_FIXES: dict[str, str] = {
    "cemm106": "House of Hundreds - I",  # the "I" is set smaller than the rest of the title
    # Our Wondrous World 3: a unit's opening page comes before its first chapter.
    "ceev101": "Family and Friends",
    "ceev104": "Getting to Know Plants",
    "ceev107": "Water — A Precious Gift",
    "ceev109": "Staying Healthy and Happy",  # letter spacing splits the word
    "ceev110": "This World of Things",
    # The World Around Us 4 and 5: the same unit opening pages.
    "deev101": "Living Together",
    "deev103": "Nature Trail",
    "deev105": "Food for Health",
    "deev107": "How Things Work",
    "deev109": "Different Lands, Different Lives",
    "eeev101": "Water — The Essence of Life",
    "eeev103": "The Mystery of Food",
    "eeev105": "Our Vibrant Country",
    "eeev107": "Energy — How Things Work",
    "eeev109": "Rhythms of Nature",
    # Santoor 4: titles in a display font, with some letters set as larger capitals.
    "desa101": "Together We Can",
    "desa104": "One Thing at a Time",
    "desa105": "The Old Stag",
    "desa107": "Fit Body, Fit Mind, Fit Nation",
    "desa111": "A Journey to the Magical Mountains",
    "eemm114": "Maps and Locations",
    # Ganita Prakash: titles in a display font, set in capitals.
    "fegp101": "Patterns in Mathematics",
    "fegp102": "Lines and Angles",
    "fegp103": "Number Play",
    "fegp104": "Data Handling and Presentation",
    "fegp105": "Prime Time",
    "fegp106": "Perimeter and Area",
    "fegp108": "Playing with Constructions",
    "fegp109": "Symmetry",
    "fegp110": "The Other Side of Zero",
    # Poorvi is published a unit at a time: each file holds three or four chapters.
    "fepr101": "Unit 1: Fables and Folk Tales",
    "fepr102": "Unit 2: Friendship",
    "fepr103": "Unit 3: Nurturing Nature",
    "fepr104": "Unit 4: Sports and Wellness",
    "fepr105": "Unit 5: Culture and Tradition",
}


def tidy_title(title: str) -> str:
    title = re.sub(r"^\d+\.\s*", "", " ".join(title.split()))  # "2. Badal and Moti"
    half = len(title) // 2
    if len(title) % 2 == 0 and title[:half] == title[half:]:  # "Time Goes OnTime Goes On"
        title = title[:half]
    return title.strip()


def chapter_title(pdf: Path) -> str:
    """The chapter title: the largest text on the first page that is not the chapter number."""
    fixed = TITLE_FIXES.get(pdf.stem)
    if fixed:
        return fixed
    runs: list[tuple[float, str]] = []

    def visit(text: str, cm: list[float], tm: list[float], _font: object, size: float) -> None:
        if text.strip():
            scale = math.hypot(tm[0], tm[1]) * math.hypot(cm[0], cm[1])
            runs.append((round(size * scale, 1), " ".join(text.split())))

    PdfReader(pdf).pages[0].extract_text(visitor_text=visit)
    for size in sorted({s for s, _ in runs}, reverse=True):
        pieces = _dedupe_runs([t for s, t in runs if s == size and not t.isdigit()])
        title = tidy_title(" ".join(pieces))
        if re.search(r"[A-Za-z]{2}", title):
            # Some English books open each unit with a picture to talk about.
            if any(t == "Picture reading" for _, t in runs):
                return f"{title}: picture reading"
            return title
    return ""


# --- the whole job -------------------------------------------------------------------------


def fetch_book(book: Book, root: Path, *, force: bool) -> list[str]:
    """Download one book if any chapter is missing, then extract text. Returns failed keys."""
    keys = [chapter_key(book, n) for n in range(1, book.chapters + 1)]
    missing = [
        k for k in keys if not (pdf_path(root, k).exists() and looks_like_pdf(pdf_path(root, k)))
    ]
    if missing:
        archive = root / "ncert" / "zip" / f"{book.code}dd.zip"
        if not archive.exists():
            download(BOOK_ZIP_URL.format(code=book.code), archive)
        unpack_book(book, archive, root)
        archive.unlink()  # the chapter PDFs are all we keep
    failed = []
    for key in keys:
        pdf, text = pdf_path(root, key), text_path(root, key)
        try:
            if not looks_like_pdf(pdf):
                raise IncompleteDownload("chapter missing from the book's zip")
            if force or not text.exists():
                text.parent.mkdir(parents=True, exist_ok=True)
                text.write_text(extract_text(pdf), encoding="utf-8")
        except Exception as error:  # keep going; report at the end
            failed.append(key)
            print(f"  {key} FAILED: {error}", file=sys.stderr)
    return failed


def books_for(grades: list[int] | None) -> tuple[Book, ...]:
    """The books of the chosen classes, or every book when no class is chosen."""
    return tuple(b for b in BOOKS if not grades or b.grade in grades)


def fetch_all(root: Path, *, force: bool = False, books: tuple[Book, ...] = BOOKS) -> list[str]:
    failed: list[str] = []
    for book in books:
        print(f"Class {book.grade} {book.title} ({book.chapters} chapters)")
        try:
            failed += fetch_book(book, root, force=force)
        except Exception as error:
            print(f"  FAILED: {error}. Run the command again to resume.", file=sys.stderr)
            failed += [chapter_key(book, n) for n in range(1, book.chapters + 1)]
    return failed


def build_index(root: Path) -> list[dict[str, object]]:
    """The chapter list: facts about each chapter (title, book, link), never its text."""
    entries: list[dict[str, object]] = []
    for book in BOOKS:
        for chapter in range(1, book.chapters + 1):
            key = chapter_key(book, chapter)
            pdf = pdf_path(root, key)
            entries.append(
                {
                    "id": f"ncert-{key}",
                    "board": "NCERT",
                    "grade": book.grade,
                    "subject": book.subject,
                    "book": book.title,
                    "number": chapter,
                    "title": (chapter_title(pdf) if pdf.exists() else "") or f"Chapter {chapter}",
                    "source_url": PDF_URL.format(code=book.code, chapter=chapter),
                    "text_file": f"ncert/text/{key}.txt",
                }
            )
    return entries


def write_index(entries: list[dict[str, object]]) -> None:
    about = (
        "NCERT class 3-6 chapters, English editions, generated by `python -m app.library.ncert "
        "--write-index`. Titles were read from the chapter PDFs and checked by hand; fix any "
        "wrong one here. The chapter text is not in this file: it is downloaded to "
        "backend/data/textbooks."
    )
    lines = ",\n    ".join(json.dumps(entry, ensure_ascii=False) for entry in entries)
    INDEX_FILE.write_text(
        f'{{\n  "_about": {json.dumps(about)},\n  "chapters": [\n    {lines}\n  ]\n}}\n',
        encoding="utf-8",
        newline="\n",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Download NCERT class 3-6 chapters (one time).")
    parser.add_argument("--force", action="store_true", help="extract the text again")
    parser.add_argument(
        "--write-index",
        action="store_true",
        help=f"also rewrite the committed chapter list ({INDEX_FILE.name}) from the PDFs",
    )
    parser.add_argument(
        "--class",
        dest="grades",
        type=int,
        action="append",
        choices=sorted({book.grade for book in BOOKS}),
        help="download this class only (repeat for more classes); the default is every class",
    )
    args = parser.parse_args()
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    root = Path(get_settings().textbooks_dir)
    books = books_for(args.grades)
    failed = fetch_all(root, force=args.force, books=books)
    total = sum(book.chapters for book in books)
    print(f"Done: {total - len(failed)} of {total} chapters in {root.resolve()}")
    if args.write_index:
        write_index(build_index(root))
        print(f"Wrote {INDEX_FILE}")
    if failed:
        print("Run the command again to retry: " + ", ".join(failed), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
