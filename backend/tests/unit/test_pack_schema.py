from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.pack import Pack
from tests.helpers import example_spec


def test_the_skills_example_spec_is_a_valid_pack() -> None:
    pack = Pack.model_validate(example_spec())

    assert pack.meta.title == "Fractions: Halves and Quarters"
    assert pack.symbols.curiosity == "triangle"
    assert len(pack.tiers.scaffolded.try_it or []) == 3
    assert pack.exit_ticket.a[1].answer == "4"


def test_a_pack_survives_a_round_trip_through_json() -> None:
    pack = Pack.model_validate(example_spec())

    again = Pack.model_validate(pack.model_dump(mode="json", exclude_none=True))

    assert again == pack


def test_a_question_may_be_a_plain_string_and_big_idea_one_paragraph() -> None:
    spec = example_spec()
    spec["tiers"]["curiosity"]["try_it"][0] = "How many quarters make one whole?"
    spec["tiers"]["curiosity"]["big_idea"] = "One paragraph."

    pack = Pack.model_validate(spec)

    assert pack.tiers.curiosity.try_it is not None
    assert pack.tiers.curiosity.try_it[0].q == "How many quarters make one whole?"
    assert pack.tiers.curiosity.big_idea == ["One paragraph."]


def _set(spec: dict[str, Any], path: str, value: Any) -> None:
    *parents, last = path.split(".")
    node = spec
    for key in parents:
        node = node[key]
    node[last] = value


@pytest.mark.parametrize(
    ("path", "value"),
    [
        ("meta.language", "fr"),
        ("meta.grade", 8),
        ("meta.slug", "Not A Slug"),
        ("meta.title", "   "),
        ("symbols.curiosity", "star"),
        ("tiers.curiosity.colouring", ["an unknown section"]),
        ("exit_ticket.a", [{"q": "A question with no answer"}]),
        ("unexpected", "field"),
    ],
)
def test_a_pack_with_a_wrong_shape_is_refused(path: str, value: Any) -> None:
    spec = example_spec()
    _set(spec, path, value)

    with pytest.raises(ValidationError):
        Pack.model_validate(spec)


def test_a_pack_must_have_all_three_pathways() -> None:
    spec = example_spec()
    del spec["tiers"]["accessible"]

    with pytest.raises(ValidationError):
        Pack.model_validate(spec)
