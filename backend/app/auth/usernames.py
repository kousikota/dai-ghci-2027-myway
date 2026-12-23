"""Student usernames: grade + section + roll number, such as 4A24 or 6B17."""

import re

MIN_GRADE = 3
MAX_GRADE = 6
MAX_ROLL_NUMBER = 999

_USERNAME = re.compile(r"^([3-6])([A-Z])([1-9][0-9]{0,2})$")


class InvalidStudentDetails(ValueError):
    pass


def normalise_section(section: str) -> str:
    cleaned = section.strip().upper()
    if len(cleaned) != 1 or not ("A" <= cleaned <= "Z"):
        raise InvalidStudentDetails("Section must be a single letter, such as A.")
    return cleaned


def make_username(grade: int, section: str, roll_number: int) -> str:
    if not MIN_GRADE <= grade <= MAX_GRADE:
        raise InvalidStudentDetails(f"Grade must be between {MIN_GRADE} and {MAX_GRADE}.")
    if not 1 <= roll_number <= MAX_ROLL_NUMBER:
        raise InvalidStudentDetails(f"Roll number must be between 1 and {MAX_ROLL_NUMBER}.")
    return f"{grade}{normalise_section(section)}{roll_number}"


def normalise_username(raw: str) -> str | None:
    """Return the canonical form of a typed username, or None if it cannot be a valid one."""
    candidate = raw.strip().upper()
    return candidate if _USERNAME.match(candidate) else None
