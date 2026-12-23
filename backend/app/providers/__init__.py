"""Choosing providers from settings. Only the fake providers exist until the M3 comparison."""

from app.config import Settings
from app.providers.base import (
    ContentGenerationProvider,
    Providers,
    TextExtractionProvider,
)
from app.providers.fake import FakeContentGenerator, FakeTextExtractor

_EXTRACTORS: dict[str, type[TextExtractionProvider]] = {"fake": FakeTextExtractor}
_GENERATORS: dict[str, type[ContentGenerationProvider]] = {"fake": FakeContentGenerator}


def make_providers(settings: Settings) -> Providers:
    return Providers(
        extraction=_EXTRACTORS[settings.extraction_provider](),
        generation=_GENERATORS[settings.generation_provider](),
    )
