"""Fake providers: deterministic, instant and offline.

Used by every automated test and by local development until a real provider is chosen (M3).
The content is built from the source text with fixed templates, so it is clearly placeholder
material, but it passes the pack schema and the validation rules like a real pack must.
"""

import re

from app.providers.base import ExtractedText, SharedContent, SourceContent
from app.schemas.pack import (
    AudioScripts,
    Example,
    ExitQuestion,
    ExitTicket,
    Language,
    Pathway,
    PathwayKey,
    Picture,
    Question,
    Word,
)

FAKE_NOTE = (
    "Made by the fake provider for testing: placeholder content, not real learning material."
)

# A plain open book: black lines only, so it photocopies well.
BOOK_SVG = (
    "<svg viewBox='0 0 240 120' fill='none' stroke='#111' stroke-width='2'>"
    "<path d='M120 20C95 8 55 8 25 18V106C55 96 95 96 120 108C145 96 185 96 215 106V18"
    "C185 8 145 8 120 20Z'/><path d='M120 20V108'/>"
    "<path d='M45 40H100M45 56H100M45 72H90M140 40H195M140 56H195M140 72H185'/></svg>"
)

FAKE_EXTRACTED_TEXT = (
    "Plants need water, air and sunlight to grow. The roots take in water from the soil. "
    "The leaves use sunlight to make food for the plant."
)


def sentences(text: str, limit: int = 3) -> list[str]:
    """The first few sentences: a whole chapter would make a placeholder handout far too long."""
    flat = " ".join(text.split())
    parts = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", flat) if s.strip()]
    return (parts or [flat])[:limit]


def key_words(text: str, count: int = 3) -> list[str]:
    """The longest distinct words, as stand-ins for the chapter's key terms."""
    seen: dict[str, None] = {}
    for word in re.findall(r"[^\W\d_]{4,}", text):
        seen.setdefault(word.lower(), None)
    return sorted(seen, key=lambda w: (-len(w), w))[:count] or ["idea"]


def syllables(word: str) -> str:
    """A rough split after each vowel group, only to show where the syllable guide goes."""
    parts = re.findall(r"[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?", word, flags=re.IGNORECASE)
    return "·".join(parts) if len("".join(parts)) == len(word) and len(parts) > 1 else word


class FakeTextExtractor:
    name = "fake"

    def extract_text(self, image: bytes, language: Language) -> ExtractedText:
        return ExtractedText(
            text=FAKE_EXTRACTED_TEXT,
            unsure=["Fake reader: the last line of the photo was too blurred to read."],
        )


class FakeContentGenerator:
    name = "fake"

    def generate_pathway(self, source: SourceContent, pathway: PathwayKey) -> Pathway:
        lines = sentences(source.text)
        words = key_words(source.text)
        first = lines[0]
        topic = source.title
        if pathway == "curiosity":
            return Pathway(
                big_idea=lines,
                words=[Word(word=w, help="a key word in this lesson") for w in words],
                picture=Picture(svg=BOOK_SVG, caption=f"A book open at {topic}."),
                example=Example(
                    title="Let's see how",
                    steps=[first, "Think of a place where you have seen this outside school."],
                ),
                try_it=[
                    Question(q=f"Why is {topic} useful? Give one reason.", answer="Open answer."),
                    Question(q=f"Where do you see {topic} at home?", answer="Open answer."),
                    Question(q=f"What else do you want to know about {topic}?", answer="Open."),
                ],
                think=f"What would change if there were no {topic} in the world?",
            )
        if pathway == "scaffolded":
            return Pathway(
                big_idea=[*lines, "Let us go one step at a time."],
                words=[Word(word=w, help="a key word in this lesson") for w in words],
                picture=Picture(svg=BOOK_SVG, caption=f"A book open at {topic}."),
                example=Example(
                    title="Let's see how",
                    steps=["Read the first sentence slowly.", first, "Now say it in your words."],
                ),
                try_it=[
                    Question(q=f"What is this lesson about? Hint: {topic}.", answer=topic),
                    Question(q=f"Say one fact from the lesson. Hint: read: {first}", answer=first),
                    Question(q=f"Tell a friend one thing about {topic}.", answer="Open answer."),
                ],
                think=f"Which part of {topic} was new for you today?",
            )
        return Pathway(
            big_idea=[*lines, "Read it slowly. Look at the picture."],
            words=[Word(word=syllables(w), help="a key word in this lesson") for w in words],
            picture=Picture(svg=BOOK_SVG, caption=f"A book open at {topic}."),
            example=Example(
                title="Let's see how",
                steps=["Look at the picture.", first, "Point to the key words."],
            ),
            try_it=[
                Question(q=f"This lesson is about ______. Hint: {topic}.", answer=topic),
                Question(q="Circle one key word in the lesson.", answer="Any key word."),
                Question(q=f"Draw one thing about {topic}.", answer="Any fitting drawing."),
            ],
            think=f"Draw what {topic} means to you.",
        )

    def generate_shared(self, source: SourceContent) -> SharedContent:
        topic = source.title
        options = [topic, "A story about a king", "How to cook rice"]
        first = sentences(source.text)[0]
        return SharedContent(
            exit_ticket=ExitTicket(
                a=[
                    ExitQuestion(q="What is this lesson about?", options=options, answer=topic),
                    ExitQuestion(
                        q="Is this lesson from your textbook?", options=["Yes", "No"], answer="Yes"
                    ),
                ],
                b=[
                    ExitQuestion(
                        q="Which lesson did you just read?", options=options[::-1], answer=topic
                    ),
                    ExitQuestion(
                        q="Did the lesson have a picture?", options=["Yes", "No"], answer="Yes"
                    ),
                ],
            ),
            audio=AudioScripts(
                walkthrough=f"Hello! Today we will learn about {topic}. [pause]\n{first} "
                "[pause]\nSay it with me. [long pause]\nWell done!",
                explore=f"Here is a puzzle about {topic}. [pause]\nWhere else could you see "
                "this idea? [long pause]\nTry to find one example at home.",
            ),
            source_summary=f"{topic}, class {source.grade} {source.subject}. {FAKE_NOTE}",
            notes=[FAKE_NOTE],
        )
