"""The learning pack: three pathways, exit tickets, audio scripts and teacher notes.

The JSON shape is the spec format in `.claude/skills/myway/references/content-generation.md`
(`assets/example-spec.json` is a complete example), so a stored pack can still be fed to
`scripts/build_worksheets.py`. The keys keep that format's names (`tiers`, `try_it`, ...).

This schema checks the shape of a pack. Checks that compare the three pathways with each other
(same sections, similar length, no words that reveal the pathway) live in
`app/services/validation.py`, because a teacher may save a draft that still breaks them.
"""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Language = Literal["en", "ta", "hi"]
Board = Literal["NCERT", "Samacheer Kalvi"]
PathwayKey = Literal["curiosity", "scaffolded", "accessible"]
Shape = Literal["circle", "triangle", "square", "diamond", "plus"]

PATHWAYS: tuple[PathwayKey, ...] = ("curiosity", "scaffolded", "accessible")
# The sections of a handout, in print order.
SECTIONS = ("big_idea", "words", "example", "picture", "try_it", "think")

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PackMeta(_Strict):
    title: ShortText
    subject: ShortText
    grade: Annotated[int, Field(ge=3, le=6)]
    board: ShortText
    language: Language
    slug: Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=80)]


class Symbols(_Strict):
    """The neutral corner shape printed on each handout. Only the teacher key explains them."""

    curiosity: Shape
    scaffolded: Shape
    accessible: Shape


class Word(_Strict):
    word: ShortText
    help: str = ""


class Picture(_Strict):
    svg: Annotated[str, Field(max_length=20000)]
    caption: str = ""


class Example(_Strict):
    title: str = ""
    steps: list[Text]


class Question(_Strict):
    """A question on a handout. `answer` is for the teacher key only."""

    q: Text
    answer: str = ""
    lines: Annotated[int, Field(ge=1, le=6)] | None = None
    options: list[ShortText] | None = None

    @model_validator(mode="before")
    @classmethod
    def _plain_string(cls, value: Any) -> Any:
        # The spec format allows a question to be a plain string.
        return {"q": value} if isinstance(value, str) else value


class Pathway(_Strict):
    """One version of the handout. Every section is optional, but the three pathways must use
    the same sections (checked by the validation service)."""

    big_idea: list[Text] | None = None
    words: list[Word] | None = None
    picture: Picture | None = None
    example: Example | None = None
    try_it: list[Question] | None = None
    think: str | None = None

    @model_validator(mode="before")
    @classmethod
    def _paragraph(cls, value: Any) -> Any:
        if isinstance(value, dict) and isinstance(value.get("big_idea"), str):
            return {**value, "big_idea": [value["big_idea"]]}
        return value


class Pathways(_Strict):
    curiosity: Pathway
    scaffolded: Pathway
    accessible: Pathway

    def items(self) -> list[tuple[PathwayKey, Pathway]]:
        return [(key, getattr(self, key)) for key in PATHWAYS]


class ExitQuestion(_Strict):
    q: Text
    options: list[ShortText] | None = None
    answer: ShortText


class ExitTicket(_Strict):
    """Slip A is answered before the handout, slip B after. The same for every pathway."""

    a: list[ExitQuestion]
    b: list[ExitQuestion]


class AudioScripts(_Strict):
    walkthrough: str = ""
    explore: str = ""


class TeacherNotes(_Strict):
    source_summary: str = ""
    # Parts of the source that could not be read: shown to the teacher as "please check".
    unsure: list[str] = Field(default_factory=list)
    # Anything added beyond the source page, to verify before use.
    enrichment: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class Pack(_Strict):
    meta: PackMeta
    symbols: Symbols
    labels: dict[str, str] | None = None
    tiers: Pathways
    exit_ticket: ExitTicket
    audio: AudioScripts = Field(default_factory=AudioScripts)
    teacher: TeacherNotes = Field(default_factory=TeacherNotes)
