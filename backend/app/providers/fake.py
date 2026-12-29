"""Fake providers: deterministic, instant and offline.

Used by every automated test and by local development until a real provider is chosen (M3).
The content is built from the source text with fixed templates, so it is clearly placeholder
material, but it passes the pack schema and the validation rules like a real pack must.
"""

import re

from app.providers.base import ExtractedText, SharedContent, SourceContent
from app.schemas.pack import (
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
    """Placeholder pathways shaped like each pathway's brief (see the myway-* skills)."""

    name = "fake"

    def generate_pathway(self, source: SourceContent, pathway: PathwayKey) -> Pathway:
        lines = sentences(source.text)
        words = key_words(source.text)
        first = lines[0]
        topic = source.title
        picture = Picture(svg=BOOK_SVG, caption=f"A book open at {topic}.")
        if pathway == "curiosity":
            return Pathway(
                summary=[first, f"Where do you meet {topic} outside school?"],
                big_idea=[f"You can meet {topic} outside school too.", *lines],
                words=[Word(word=w, help="a key word in this lesson") for w in words],
                picture=picture,
                example=Example(
                    title="",
                    steps=[
                        "Find one thing in the classroom that links to this lesson.",
                        first,
                        "Tell a partner what you noticed.",
                    ],
                ),
                try_it=[
                    Question(
                        q=f"Why is {topic} useful? Give one reason.",
                        answer="Open answer.",
                        explanation="Any reason that uses the lesson.",
                    ),
                    Question(
                        q=f"Where do you see {topic} at home?",
                        answer="Open answer.",
                        explanation="Any fitting example from home.",
                    ),
                    Question(
                        q=f"How could you use {topic} to help a friend?",
                        answer="Open answer.",
                        explanation="Any use that fits the lesson.",
                    ),
                ],
                think=[
                    f"What would change if there were no {topic} in the world?",
                    f"What else would you like to find out about {topic}?",
                ],
                audio=f"Here is a puzzle about {topic}. [pause]\nWhere else could you see "
                "this idea? [long pause]\nTry to find one example at home.",
            )
        if pathway == "scaffolded":
            return Pathway(
                summary=[first, "We will learn it one small step at a time."],
                big_idea=[*lines, "Let us go one step at a time."],
                words=[Word(word=w, help="a key word in this lesson") for w in words],
                picture=picture,
                example=Example(
                    title="",
                    steps=[
                        "Step 1: Read the first sentence slowly.",
                        f"Step 2: Find the key word in it: {words[0]}.",
                        "Step 3: Say the sentence in your own words.",
                    ],
                ),
                try_it=[
                    Question(
                        q="What is this lesson about?",
                        hints=["Look at the title.", f"The title is {topic}."],
                        answer=topic,
                        explanation="The title names the lesson.",
                    ),
                    Question(
                        q="Say one fact from the lesson.",
                        hints=["Read the big idea again.", f"Start with: {first}"],
                        answer=first,
                        explanation="The first sentence of the big idea is a fact from the lesson.",
                    ),
                    Question(
                        q=f"Tell a friend one thing about {topic}.",
                        hints=["Pick one key word.", "Make a sentence with it."],
                        answer="Open answer.",
                        explanation="Any true sentence about the lesson.",
                    ),
                ],
                think=[f"Which part of {topic} was new for you today?"],
                audio=f"Hello! Today we will learn about {topic}. [pause]\n{first} "
                "[pause]\nSay it with me. [long pause]\nWell done!",
            )
        return Pathway(
            summary=[first, "Look at the picture."],
            big_idea=[
                *lines,
                "Read it slowly. Look at the picture.",
                f"The key words help you read about {topic}.",
            ],
            words=[Word(word=syllables(w), help="a key word in this lesson") for w in words],
            picture=picture,
            example=Example(
                title="",
                steps=[
                    "Look at the picture.",
                    first,
                    "Point to the key words. Say each one aloud.",
                    "Read the big idea once more, slowly.",
                ],
            ),
            try_it=[
                Question(
                    q="This lesson is about ______.",
                    hints=["Look at the title."],
                    answer=topic,
                    explanation="The title names the lesson.",
                ),
                Question(
                    q="Circle one key word in the lesson.",
                    hints=["Find the key words list."],
                    answer="Any key word.",
                    explanation="Any word from the key words list.",
                ),
                Question(
                    q=f"Draw one thing about {topic}.",
                    hints=["Look at the picture first."],
                    answer="Any fitting drawing.",
                    explanation="Any drawing that matches the lesson.",
                ),
            ],
            think=[f"Draw what {topic} means to you."],
            audio=f"Hello! Today we will learn about {topic}. [pause]\n{first} "
            "[pause]\nLook at the picture. [long pause]\nWell done!",
        )

    def generate_shared(self, source: SourceContent) -> SharedContent:
        topic = source.title
        options = [topic, "A story about a king", "How to cook rice"]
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
            source_summary=f"{topic}, class {source.grade} {source.subject}. {FAKE_NOTE}",
            notes=[FAKE_NOTE],
        )
