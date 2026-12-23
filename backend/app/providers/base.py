"""Interfaces for AI providers, so a model can be swapped by configuration (SKILL.md section 5).

Providers receive textbook content only. Nothing here may carry a student's username, name or
answers: the types below have no field for them.
"""

from dataclasses import dataclass, field
from typing import Protocol

from app.schemas.pack import AudioScripts, ExitTicket, Language, Pathway, PathwayKey


@dataclass(frozen=True)
class SourceContent:
    """What a lesson is about: the only thing sent to a generation provider."""

    title: str
    subject: str
    grade: int
    board: str
    language: Language
    text: str


@dataclass(frozen=True)
class ExtractedText:
    text: str
    # Words or lines the reader could not make out, for the teacher to check.
    unsure: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class SharedContent:
    """Generated once per lesson, so it is the same for every pathway."""

    exit_ticket: ExitTicket
    audio: AudioScripts
    source_summary: str
    enrichment: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


class TextExtractionProvider(Protocol):
    name: str

    def extract_text(self, image: bytes, language: Language) -> ExtractedText: ...


class ContentGenerationProvider(Protocol):
    name: str

    def generate_pathway(self, source: SourceContent, pathway: PathwayKey) -> Pathway:
        """One pathway, from its own prompt on top of the shared base prompt."""
        ...

    def generate_shared(self, source: SourceContent) -> SharedContent:
        """Exit tickets, both audio scripts and the teacher notes."""
        ...


@dataclass(frozen=True)
class Providers:
    extraction: TextExtractionProvider
    generation: ContentGenerationProvider
