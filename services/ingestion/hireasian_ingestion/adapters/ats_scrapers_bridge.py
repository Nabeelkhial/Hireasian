"""Optional bridge to PyPI `ats-scrapers` (MIT).

Used when installed; never required for Greenhouse/Lever/Ashby/SmartRecruiters/RemoteOK
native adapters. Prefer native adapters for the Phase 3 smoke path.
"""

from __future__ import annotations

from typing import Any

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.normalize import (
    NormalizedJob,
    content_hash_for,
    strip_html,
)


def ats_scrapers_available() -> bool:
    try:
        import ats_scrapers  # noqa: F401

        return True
    except ImportError:
        return False


def _job_from_ats(job: Any, *, provider: str, company_name: str) -> NormalizedJob | None:
    title = getattr(job, "title", None)
    external = getattr(job, "ats_id", None) or getattr(job, "uuid", None)
    apply_url = str(getattr(job, "apply_url", None) or getattr(job, "url", None) or "")
    if not title or not external or not apply_url:
        return None
    location = getattr(job, "location", None)
    description = getattr(job, "description", None)
    description_text = strip_html(description) if isinstance(description, str) else description
    company = getattr(job, "company", None) or company_name
    digest = content_hash_for(
        title=title,
        company_name=company,
        location=location,
        apply_url=apply_url,
        description_text=description_text,
    )
    raw = getattr(job, "raw", None) or {}
    if hasattr(job, "model_dump"):
        try:
            raw = {**(raw if isinstance(raw, dict) else {}), "_ats_scrapers": job.model_dump(mode="json")}
        except Exception:
            pass
    return NormalizedJob(
        source=provider,
        external_id=str(external),
        title=title,
        company_name=company,
        location=location,
        apply_url=apply_url,
        source_url=str(getattr(job, "url", None) or apply_url),
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw=raw if isinstance(raw, dict) else {"value": raw},
    )


class AtsScrapersAdapter:
    """Fetch via ats-scrapers get_scraper(provider, slug) when dependency is present."""

    def __init__(self, provider: str) -> None:
        self.provider = provider

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        if not ats_scrapers_available():
            raise RuntimeError(
                "ats-scrapers is not installed. "
                'Install with: pip install "ats-scrapers[scrapers]"'
            )
        from ats_scrapers.scrapers import get_scraper

        scraper = get_scraper(self.provider, board.board_identifier)
        jobs = scraper.fetch()
        out: list[NormalizedJob] = []
        for job in jobs or []:
            normalized = _job_from_ats(job, provider=self.provider, company_name=board.company_name)
            if normalized is not None:
                out.append(normalized)
        return out
