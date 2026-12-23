import pytest

from app.auth.usernames import InvalidStudentDetails, make_username, normalise_username


@pytest.mark.parametrize(
    ("grade", "section", "roll", "expected"),
    [(4, "A", 24, "4A24"), (6, "B", 17, "6B17"), (3, "c", 1, "3C1"), (5, " d ", 120, "5D120")],
)
def test_make_username(grade: int, section: str, roll: int, expected: str) -> None:
    assert make_username(grade, section, roll) == expected


@pytest.mark.parametrize(
    ("grade", "section", "roll"),
    [
        (2, "A", 1),  # below the supported grades
        (7, "A", 1),  # above the supported grades
        (4, "", 1),  # no section
        (4, "AB", 1),  # two-letter section
        (4, "1", 1),  # section is not a letter
        (4, "A", 0),  # roll numbers start at 1
        (4, "A", 1000),  # too long for a username
    ],
)
def test_make_username_rejects_invalid_details(grade: int, section: str, roll: int) -> None:
    with pytest.raises(InvalidStudentDetails):
        make_username(grade, section, roll)


@pytest.mark.parametrize(
    ("typed", "expected"),
    [
        ("4a24", "4A24"),
        (" 6B17 ", "6B17"),
        ("4A024", None),  # leading zero: not a username we generate
        ("8A1", None),
        ("4A", None),
        ("teacher@school.test", None),
    ],
)
def test_normalise_username(typed: str, expected: str | None) -> None:
    assert normalise_username(typed) == expected
