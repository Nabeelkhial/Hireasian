"""Backfill geographic intelligence on existing canonical jobs."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.job import Job
from hireasian_ingestion.enrichment import enrich_job
from hireasian_ingestion.geo import GEO_EXTRACTION_VERSION


def country_coverage(session: Session) -> dict[str, int]:
    rows = session.execute(
        select(Job.country_code, func.count()).where(Job.is_active.is_(True)).group_by(Job.country_code)
    ).all()
    out: dict[str, int] = {}
    for code, count in rows:
        out[str(code) if code else "unknown"] = int(count)
    return out


def backfill_geography(
    session: Session,
    *,
    limit: int | None = None,
    only_unknown: bool = True,
    reindex: bool = True,
) -> dict[str, Any]:
    before = country_coverage(session)
    stmt = select(Job).where(Job.is_active.is_(True))
    if only_unknown:
        stmt = stmt.where(Job.country_code.is_(None))
    if limit:
        stmt = stmt.limit(limit)
    jobs = list(session.scalars(stmt).all())
    updated = 0
    still_unknown = 0
    for job in jobs:
        enriched = enrich_job(
            title=job.title,
            company_name=job.company_name,
            location=job.location,
            description=job.description_text,
            raw=job.raw if isinstance(job.raw, dict) else {},
        )
        changed = False
        # Overwrite geo fields from enricher (including clearing false positives → None)
        replacements = {
            "country": enriched.country,
            "country_code": enriched.country_code,
            "city": enriched.city,
            "region": enriched.region,
            "workplace_type": enriched.workplace_type or job.workplace_type,
            "remote_scope": enriched.remote_scope or job.remote_scope,
            "eligible_countries": enriched.eligible_countries,
            "location_confidence": enriched.location_confidence,
            "location_provenance": enriched.location_provenance,
            "extraction_version": enriched.extraction_version,
        }
        for attr, value in replacements.items():
            if getattr(job, attr, None) != value:
                setattr(job, attr, value)
                changed = True
        if changed:
            updated += 1
        if not job.country_code:
            still_unknown += 1

    session.commit()
    after = country_coverage(session)

    indexed = 0
    if reindex:
        try:
            from app.modules.search.jobs_index import reindex_jobs

            active = list(session.scalars(select(Job).where(Job.is_active.is_(True))).all())
            indexed = reindex_jobs(active)
        except Exception:
            indexed = 0

    return {
        "scanned": len(jobs),
        "updated": updated,
        "still_unknown_in_batch": still_unknown,
        "before": before,
        "after": after,
        "geo_version": GEO_EXTRACTION_VERSION,
        "typesense_reindexed": indexed,
    }
