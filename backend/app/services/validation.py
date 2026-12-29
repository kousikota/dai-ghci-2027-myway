"""ContentValidationService: checks a pack before the teacher approves it.

Ported from `validate()` in `.claude/skills/myway/scripts/build_worksheets.py`. The shape checks
that script also makes (language, symbol names, missing pathways, unknown sections) are enforced
by the Pydantic schema in `app/schemas/pack.py`; this module keeps the rules that compare the
three pathways with each other, plus the exit-ticket rules.

- An error blocks approval.
- A warning goes on the teacher's "please check" list with the parts of the source that could
  not be read; the teacher decides.
"""

import re
from collections.abc import Iterator
from typing import Any, Literal

from pydantic import BaseModel

from app.schemas.pack import EXTRAS, PATHWAYS, SECTIONS, Pack, Pathway

# Words that would give the pathway away if a child saw them on their handout.
LEAK = re.compile(
    r"slow[\s-]?learner|dyslexi|remedial|gifted|advanced|booster|scaffold|\btier\b|\blevel\s*\d",
    re.IGNORECASE,
)
# The longest pathway may have at most this much more text than the shortest.
MAX_LENGTH_RATIO = 1.4
EXIT_QUESTIONS_PER_SLIP = 2


class Issue(BaseModel):
    rule: str
    message: str


class CheckItem(BaseModel):
    """One line on the teacher's "please check" list."""

    kind: Literal["unsure", "warning", "enrichment"]
    message: str


class ValidationReport(BaseModel):
    errors: list[Issue]
    warnings: list[Issue]
    please_check: list[CheckItem]

    @property
    def ok(self) -> bool:
        return not self.errors


def student_text(node: Any, skip: tuple[str, ...] = ()) -> Iterator[str]:
    """Every piece of student-facing text, skipping drawings, teacher-only answers and
    explanations, and any keys in `skip`."""
    if isinstance(node, BaseModel):
        node = node.model_dump(exclude_none=True)
    if isinstance(node, str):
        yield node
    elif isinstance(node, list):
        for item in node:
            yield from student_text(item, skip)
    elif isinstance(node, dict):
        for key, value in node.items():
            if key not in ("svg", "answer", "explanation", "lines", *skip):
                yield from student_text(value, skip)


def used_sections(pathway: Pathway) -> tuple[str, ...]:
    return tuple(section for section in SECTIONS if getattr(pathway, section))


def validate_pack(pack: Pack) -> ValidationReport:
    errors: list[Issue] = []
    warnings: list[Issue] = []
    pathways = dict(pack.tiers.items())

    symbols = [getattr(pack.symbols, key) for key in PATHWAYS]
    if len(set(symbols)) < len(PATHWAYS):
        errors.append(Issue(rule="distinct_symbols", message="Each pathway needs its own symbol."))

    sections = {key: used_sections(pathway) for key, pathway in pathways.items()}
    if len(set(sections.values())) > 1:
        detail = "; ".join(f"{key}: {', '.join(used) or 'none'}" for key, used in sections.items())
        errors.append(
            Issue(
                rule="same_sections",
                message="The pathways use different sections, so the handouts would not look "
                f"alike ({detail}).",
            )
        )

    # Compare the printed handouts only: the summary and audio are not on the page.
    sizes = {
        key: sum(len(s) for s in student_text(pathway, EXTRAS)) for key, pathway in pathways.items()
    }
    shortest, longest = min(sizes.values()), max(sizes.values())
    if shortest and longest / shortest > MAX_LENGTH_RATIO:
        warnings.append(
            Issue(
                rule="even_length",
                message="The pathways have very different amounts of text "
                f"({', '.join(f'{k} {v}' for k, v in sizes.items())} characters). A fuller or "
                "emptier page gives the pathway away; even them out.",
            )
        )

    counts = {key: len(pathway.try_it or []) for key, pathway in pathways.items()}
    if len(set(counts.values())) > 1:
        warnings.append(
            Issue(
                rule="same_question_count",
                message="The pathways have different numbers of questions "
                f"({', '.join(f'{k} {v}' for k, v in counts.items())}); keep them equal.",
            )
        )

    for key, pathway in pathways.items():
        for text in student_text(pathway):
            hit = LEAK.search(text)
            if hit:
                warnings.append(
                    Issue(
                        rule="revealing_word",
                        message=f'{key}: "{hit.group(0)}" could tell a child which version they '
                        f'have: "{text[:60]}"',
                    )
                )

    for slip in ("a", "b"):
        questions = getattr(pack.exit_ticket, slip)
        if len(questions) != EXIT_QUESTIONS_PER_SLIP:
            errors.append(
                Issue(
                    rule="exit_ticket_count",
                    message=f"Exit-ticket slip {slip.upper()} needs exactly "
                    f"{EXIT_QUESTIONS_PER_SLIP} questions, not {len(questions)}.",
                )
            )
        for number, question in enumerate(questions, 1):
            if question.options and question.answer not in question.options:
                errors.append(
                    Issue(
                        rule="exit_ticket_answer",
                        message=f"Exit-ticket slip {slip.upper()}, question {number}: the answer "
                        f'"{question.answer}" is not one of the options.',
                    )
                )

    for key, pathway in pathways.items():
        if not pathway.summary:
            warnings.append(Issue(rule="summary_missing", message=f"{key}: the summary is empty."))
        if not (pathway.audio or "").strip():
            warnings.append(Issue(rule="audio_missing", message=f"{key}: the audio is empty."))
        unexplained = [
            str(number)
            for number, question in enumerate(pathway.try_it or [], 1)
            if not question.explanation.strip()
        ]
        if unexplained:
            warnings.append(
                Issue(
                    rule="explanation_missing",
                    message=f"{key}: question {', '.join(unexplained)} has no explanation for "
                    "the teacher key.",
                )
            )
    # Scaffolded questions carry hints that get stronger; accessible ones carry one short hint.
    for key in ("scaffolded", "accessible"):
        questions = getattr(pack.tiers, key).try_it or []
        if questions and not any(question.hints for question in questions):
            warnings.append(
                Issue(rule="hints_missing", message=f"{key}: the questions have no hints.")
            )

    please_check = [CheckItem(kind="unsure", message=m) for m in pack.teacher.unsure]
    please_check += [CheckItem(kind="warning", message=w.message) for w in warnings]
    please_check += [CheckItem(kind="enrichment", message=m) for m in pack.teacher.enrichment]
    return ValidationReport(errors=errors, warnings=warnings, please_check=please_check)
