from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import Job
from app.models.job_source import JobSource
from hireasian_ingestion.dedupe import MatchLayer, find_existing
from hireasian_ingestion.enrichment import department_of, enrich_job, posted_at, source_workplace
from hireasian_ingestion.fingerprint import content_fingerprint, description_hash
from hireasian_ingestion.normalize import NormalizedJob
from hireasian_ingestion.quality import assess_job_quality
from hireasian_ingestion.urls import is_valid_http_url, normalize_url

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class UpsertResult:
    inserted: int
    updated: int
    skipped: int
    expired: int = 0
    duplicates_detected: int = 0
    jobs_merged: int = 0
    quarantined: int = 0
    reactivated: int = 0
    invalid_urls: int = 0


def _apply_enrichment(row: Job, job: NormalizedJob) -> None:
    enriched = enrich_job(
        title=job.title,
        company_name=job.company_name,
        location=job.location,
        description=job.description_text,
        raw=job.raw,
    )
    row.normalized_title = enriched.normalized_title
    row.seniority = enriched.seniority
    row.employment_type = enriched.employment_type
    row.workplace_type = source_workplace(job.raw) or enriched.workplace_type
    row.published_at = posted_at(job.raw) or row.published_at
    row.department = department_of(job.raw) or row.department
    row.remote_scope = enriched.remote_scope
    row.country = enriched.country
    row.country_code = enriched.country_code
    row.city = enriched.city
    row.region = enriched.region
    row.eligible_countries = enriched.eligible_countries
    if hasattr(row, "location_confidence"):
        row.location_confidence = enriched.location_confidence
    if hasattr(row, "location_provenance"):
        row.location_provenance = enriched.location_provenance
    row.skills = enriched.skills or None
    row.salary_min = enriched.salary_min
    row.salary_max = enriched.salary_max
    row.salary_currency = enriched.salary_currency
    row.salary_period = enriched.salary_period
    row.extraction_version = enriched.extraction_version
    row.source_confidence = enriched.source_confidence
    row.description_hash = description_hash(job.description_text)
    row.fingerprint = content_fingerprint(
        title=job.title,
        company_name=job.company_name,
        location=job.location,
        description=job.description_text,
    )
    row.canonical_url = normalize_url(job.apply_url) or normalize_url(job.source_url)


def _upsert_source(
    session: Session,
    *,
    job_row: Job,
    job: NormalizedJob,
    now: datetime,
    reactivate_source: bool,
) -> None:
    existing = session.scalar(
        select(JobSource).where(
            JobSource.source == job.source,
            JobSource.source_job_id == job.external_id,
        )
    )
    canonical = normalize_url(job.apply_url) or normalize_url(job.source_url)
    if existing is None:
        session.add(
            JobSource(
                id=uuid.uuid4(),
                job_id=job_row.id,
                source=job.source,
                source_job_id=job.external_id,
                company_board_id=job.company_board_id,
                source_url=job.source_url or job.apply_url,
                apply_url=job.apply_url,
                canonical_url=canonical,
                is_active_on_source=True,
                consecutive_misses=0,
                content_hash=job.content_hash,
                metadata_json={"raw_keys": sorted(job.raw.keys())[:50]},
                first_seen_at=now,
                last_seen_at=now,
                last_verified_at=now,
            )
        )
        return

    existing.job_id = job_row.id
    existing.last_seen_at = now
    existing.last_verified_at = now
    existing.consecutive_misses = 0
    existing.is_active_on_source = True
    existing.content_hash = job.content_hash
    existing.apply_url = job.apply_url
    existing.source_url = job.source_url or job.apply_url
    existing.canonical_url = canonical
    if job.company_board_id is not None:
        existing.company_board_id = job.company_board_id
    if reactivate_source:
        existing.is_active_on_source = True


def upsert_jobs(
    session: Session,
    jobs: list[NormalizedJob],
    *,
    expire_missing_for_board: uuid.UUID | None = None,
    miss_threshold: int = 3,
) -> UpsertResult:
    inserted = 0
    updated = 0
    skipped = 0
    expired = 0
    duplicates_detected = 0
    jobs_merged = 0
    quarantined = 0
    reactivated = 0
    invalid_urls = 0
    now = datetime.now(timezone.utc)
    seen_source_keys: set[tuple[str, str]] = set()

    for job in jobs:
        seen_source_keys.add((job.source, job.external_id))

        if not is_valid_http_url(job.apply_url):
            invalid_urls += 1
            logger.warning(
                "invalid_apply_url source=%s external_id=%s url=%s",
                job.source,
                job.external_id,
                job.apply_url,
            )

        quality = assess_job_quality(
            title=job.title,
            company_name=job.company_name,
            apply_url=job.apply_url,
            description=job.description_text,
        )
        fp = content_fingerprint(
            title=job.title,
            company_name=job.company_name,
            location=job.location,
            description=job.description_text,
        )
        match = find_existing(
            session,
            source=job.source,
            external_id=job.external_id,
            apply_url=job.apply_url,
            source_url=job.source_url,
            fingerprint=fp,
            title=job.title,
            company_name=job.company_name,
            location=job.location,
        )

        if match.layer != MatchLayer.NONE and match.layer != MatchLayer.EXACT_SOURCE:
            duplicates_detected += 1

        if match.job is None or not match.should_merge:
            # Insert new canonical job (near-dup without merge still inserts separately)
            if quality.quarantine:
                quarantined += 1
            row = Job(
                id=uuid.uuid4(),
                source=job.source,
                external_id=job.external_id,
                company_board_id=job.company_board_id,
                title=job.title,
                company_name=job.company_name,
                location=job.location,
                apply_url=job.apply_url,
                source_url=job.source_url or job.apply_url,
                description_text=job.description_text,
                is_active=not quality.quarantine and job.is_active,
                status="quarantined" if quality.quarantine else ("active" if job.is_active else "expired"),
                quarantine_reason=quality.quarantine_reason,
                data_quality_score=quality.score,
                content_hash=job.content_hash,
                raw=job.raw,
                consecutive_misses=0,
                first_seen_at=now,
                last_seen_at=now,
                last_verified_at=now,
                fetched_at=now,
                deduplication_group_id=match.job.id if match.job is not None else None,
            )
            if match.job is not None and match.layer == MatchLayer.NEAR_DUPLICATE:
                row.deduplication_group_id = match.job.deduplication_group_id or match.job.id
            _apply_enrichment(row, job)
            session.add(row)
            session.flush()
            _upsert_source(session, job_row=row, job=job, now=now, reactivate_source=True)
            inserted += 1
            continue

        existing = match.job
        if match.layer in {MatchLayer.CANONICAL_URL, MatchLayer.FINGERPRINT}:
            jobs_merged += 1

        was_inactive = not existing.is_active
        existing.last_seen_at = now
        existing.last_verified_at = now
        existing.fetched_at = now
        existing.consecutive_misses = 0
        if job.company_board_id is not None and existing.company_board_id is None:
            existing.company_board_id = job.company_board_id
        if existing.first_seen_at is None:
            existing.first_seen_at = now

        if quality.quarantine:
            existing.status = "quarantined"
            existing.is_active = False
            existing.quarantine_reason = quality.quarantine_reason
            existing.data_quality_score = quality.score
            quarantined += 1
        else:
            existing.data_quality_score = quality.score
            if was_inactive and job.is_active:
                # Reactivate only if this source confirms active and not quarantined
                existing.is_active = True
                existing.status = "active"
                existing.closed_at = None
                reactivated += 1
            elif job.is_active and existing.status != "quarantined":
                existing.is_active = True
                existing.status = "active"

        # Merge content: prefer non-empty description; never invent
        content_changed = existing.content_hash != job.content_hash
        if content_changed or existing.apply_url != job.apply_url:
            existing.title = job.title
            existing.company_name = job.company_name
            if job.location:
                existing.location = job.location
            existing.apply_url = job.apply_url
            existing.source_url = job.source_url or job.apply_url
            if job.description_text and (
                not existing.description_text
                or len(job.description_text) >= len(existing.description_text or "")
            ):
                existing.description_text = job.description_text
            existing.content_hash = job.content_hash
            # Preserve primary source identity; keep raw from primary unless empty
            if existing.source == job.source and existing.external_id == job.external_id:
                existing.raw = job.raw
            _apply_enrichment(existing, job)
            updated += 1
        else:
            _apply_enrichment(existing, job)
            skipped += 1

        _upsert_source(session, job_row=existing, job=job, now=now, reactivate_source=True)

    # Expiry: mark source observations missing; close canonical only if no active sources remain
    if expire_missing_for_board is not None:
        board_sources = session.scalars(
            select(JobSource).where(
                JobSource.company_board_id == expire_missing_for_board,
                JobSource.is_active_on_source.is_(True),
            )
        ).all()
        touched_jobs: set[uuid.UUID] = set()
        for src in board_sources:
            key = (src.source, src.source_job_id)
            if key in seen_source_keys:
                continue
            src.consecutive_misses = int(src.consecutive_misses or 0) + 1
            if src.consecutive_misses >= miss_threshold:
                src.is_active_on_source = False
            touched_jobs.add(src.job_id)

        for job_id in touched_jobs:
            job_row = session.get(Job, job_id)
            if job_row is None or not job_row.is_active:
                continue
            active_sources = session.scalars(
                select(JobSource).where(
                    JobSource.job_id == job_id,
                    JobSource.is_active_on_source.is_(True),
                )
            ).all()
            if active_sources:
                continue
            # Also bump legacy consecutive_misses on the job for board-primary records
            job_row.consecutive_misses = int(job_row.consecutive_misses or 0) + 1
            if job_row.consecutive_misses >= miss_threshold:
                job_row.is_active = False
                job_row.status = "expired"
                job_row.closed_at = now
                expired += 1

    session.commit()

    try:
        from app.modules.search.jobs_index import upsert_job
        from sqlalchemy import select as sa_select

        for job in jobs:
            # Prefer job_sources mapping
            src = session.scalar(
                sa_select(JobSource).where(
                    JobSource.source == job.source,
                    JobSource.source_job_id == job.external_id,
                )
            )
            row = session.get(Job, src.job_id) if src else None
            if row is None:
                row = session.scalar(
                    sa_select(Job).where(
                        Job.source == job.source,
                        Job.external_id == job.external_id,
                    )
                )
            if row is not None and row.is_active:
                upsert_job(row)
    except Exception:
        pass

    return UpsertResult(
        inserted=inserted,
        updated=updated,
        skipped=skipped,
        expired=expired,
        duplicates_detected=duplicates_detected,
        jobs_merged=jobs_merged,
        quarantined=quarantined,
        reactivated=reactivated,
        invalid_urls=invalid_urls,
    )
