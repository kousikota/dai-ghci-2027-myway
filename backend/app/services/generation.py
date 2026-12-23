"""LearningPathwayGenerator: builds a pack from a lesson's source content.

Each pathway comes from its own provider call, and the shared parts (exit tickets, audio, teacher
notes) from one more, so exit tickets are the same for every pathway. The calls run in parallel:
with a hosted model that is what keeps a pack inside the 60-second target.
"""

import re
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from itertools import permutations

from app.providers.base import ContentGenerationProvider, SourceContent
from app.schemas.pack import PATHWAYS, Pack, PackMeta, Pathways, Shape, Symbols, TeacherNotes

SYMBOL_ORDERS: list[tuple[Shape, ...]] = list(permutations(("circle", "triangle", "square")))


@dataclass(frozen=True)
class GeneratedPack:
    pack: Pack
    elapsed_ms: int


def symbols_for(lesson_id: int) -> Symbols:
    """Vary which shape means which pathway from lesson to lesson, so children can't learn it."""
    order = SYMBOL_ORDERS[lesson_id % len(SYMBOL_ORDERS)]
    return Symbols(**dict(zip(PATHWAYS, order, strict=True)))


def slugify(title: str, fallback: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:60].strip("-")
    return slug or fallback


def generate_pack(
    provider: ContentGenerationProvider,
    source: SourceContent,
    *,
    lesson_id: int,
    unsure: list[str],
) -> GeneratedPack:
    started = time.perf_counter()
    with ThreadPoolExecutor(max_workers=len(PATHWAYS) + 1) as pool:
        pathway_jobs = {
            key: pool.submit(provider.generate_pathway, source, key) for key in PATHWAYS
        }
        shared_job = pool.submit(provider.generate_shared, source)
        pathways = {key: job.result() for key, job in pathway_jobs.items()}
        shared = shared_job.result()

    pack = Pack(
        meta=PackMeta(
            title=source.title,
            subject=source.subject,
            grade=source.grade,
            board=source.board,
            language=source.language,
            slug=slugify(source.title, f"lesson-{lesson_id}"),
        ),
        symbols=symbols_for(lesson_id),
        tiers=Pathways(**pathways),
        exit_ticket=shared.exit_ticket,
        audio=shared.audio,
        teacher=TeacherNotes(
            source_summary=shared.source_summary,
            unsure=list(unsure),
            enrichment=shared.enrichment,
            notes=shared.notes,
        ),
    )
    return GeneratedPack(pack=pack, elapsed_ms=round((time.perf_counter() - started) * 1000))
