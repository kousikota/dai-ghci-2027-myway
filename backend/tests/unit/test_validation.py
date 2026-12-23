"""One test per validation rule, ported from build_worksheets.py's validate()."""

from collections.abc import Callable
from typing import Any

from app.schemas.pack import Pack
from app.services.validation import ValidationReport, student_text, validate_pack
from tests.helpers import example_spec

Spec = dict[str, Any]


def report_for(change: Callable[[Spec], None] | None = None) -> ValidationReport:
    spec = example_spec()
    if change:
        change(spec)
    return validate_pack(Pack.model_validate(spec))


def rules(issues: list[Any]) -> list[str]:
    return [issue.rule for issue in issues]


def test_the_example_pack_has_no_errors_or_warnings() -> None:
    report = report_for()

    assert report.ok
    assert report.errors == []
    assert report.warnings == []


def test_each_pathway_needs_its_own_symbol() -> None:
    def same_symbol(spec: Spec) -> None:
        spec["symbols"]["accessible"] = spec["symbols"]["curiosity"]

    report = report_for(same_symbol)

    assert rules(report.errors) == ["distinct_symbols"]


def test_pathways_must_use_the_same_sections() -> None:
    def drop_think(spec: Spec) -> None:
        del spec["tiers"]["scaffolded"]["think"]

    report = report_for(drop_think)

    assert rules(report.errors) == ["same_sections"]
    assert "scaffolded" in report.errors[0].message


def test_leaving_a_section_out_of_all_three_is_fine() -> None:
    def drop_think_everywhere(spec: Spec) -> None:
        for pathway in spec["tiers"].values():
            del pathway["think"]

    assert report_for(drop_think_everywhere).ok


def test_very_different_amounts_of_text_are_a_warning() -> None:
    def pad(spec: Spec) -> None:
        spec["tiers"]["curiosity"]["big_idea"].append("More words to read. " * 40)

    report = report_for(pad)

    assert report.ok
    assert rules(report.warnings) == ["even_length"]


def test_answers_and_drawings_do_not_count_as_student_text() -> None:
    pack = Pack.model_validate(example_spec())
    texts = list(student_text(pack.tiers.scaffolded))

    assert "One half" not in texts  # an answer, for the teacher key only
    assert not any("<svg" in text for text in texts)
    assert pack.tiers.scaffolded.think in texts


def test_different_question_counts_are_a_warning() -> None:
    def extra_question(spec: Spec) -> None:
        spec["tiers"]["accessible"]["try_it"].append({"q": "Count the parts.", "answer": "4"})

    report = report_for(extra_question)

    assert "same_question_count" in rules(report.warnings)


def test_a_word_that_reveals_the_pathway_is_a_warning() -> None:
    def leak(spec: Spec) -> None:
        spec["tiers"]["accessible"]["think"] = "This is the remedial sheet."

    report = report_for(leak)

    assert rules(report.warnings) == ["revealing_word"]
    assert '"remedial"' in report.warnings[0].message


def test_level_without_a_number_is_an_ordinary_word() -> None:
    def ordinary(spec: Spec) -> None:
        spec["tiers"]["curiosity"]["think"] = "Is the water level the same in both pots?"

    assert report_for(ordinary).warnings == []


def test_each_exit_ticket_slip_needs_exactly_two_questions() -> None:
    def three_questions(spec: Spec) -> None:
        spec["exit_ticket"]["b"].append(
            {"q": "One more?", "options": ["Yes", "No"], "answer": "No"}
        )

    report = report_for(three_questions)

    assert rules(report.errors) == ["exit_ticket_count"]
    assert "slip B" in report.errors[0].message


def test_an_exit_ticket_answer_must_be_one_of_its_options() -> None:
    def wrong_answer(spec: Spec) -> None:
        spec["exit_ticket"]["a"][0]["answer"] = "one third"

    report = report_for(wrong_answer)

    assert rules(report.errors) == ["exit_ticket_answer"]


def test_missing_audio_is_a_warning() -> None:
    def no_audio(spec: Spec) -> None:
        spec["audio"]["explore"] = ""

    report = report_for(no_audio)

    assert rules(report.warnings) == ["audio_missing"]
    assert "Explore More" in report.warnings[0].message


def test_please_check_lists_unreadable_parts_warnings_and_additions() -> None:
    def notes(spec: Spec) -> None:
        spec["teacher"]["unsure"] = ["The second number in line 3 is unclear."]
        spec["audio"]["walkthrough"] = ""

    report = report_for(notes)

    assert [item.kind for item in report.please_check] == ["unsure", "warning", "enrichment"]
    assert report.please_check[0].message == "The second number in line 3 is unclear."
