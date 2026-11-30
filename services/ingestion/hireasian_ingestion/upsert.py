from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import Job
from hireasian_ingestion.normalize import NormalizedJob


@dataclass(frozen=True)
class UpsertResult:
    inserted: int
    updated: int
    skipped: int


def upsert_jobs(session: Session, jobs: list[NormalizedJob]) -> UpsertResult:
    inserted = 0
    updated = 0
    skipped = 0

    for job in jobs:
        existing = session.scalar(
            select(Job).where(
                Job.source == job.source,
                Job.external_id == job.external_id,
            )
        )
        if existing is None:
            session.add(
                Job(
                    id=uuid.uuid4(),
                    source=job.source,
                    external_id=job.external_id,
                    title=job.title,
                    company_name=job.company_name,
                    location=job.location,
                    apply_url=job.apply_url,
                    description_text=job.description_text,
                    is_active=job.is_active,
                    content_hash=job.content_hash,
                    raw=job.raw,
                )
            )
            inserted += 1
            continue

        if existing.content_hash == job.content_hash and existing.is_active == job.is_active:
            skipped += 1
            continue

        existing.title = job.title
        existing.company_name = job.company_name
        existing.location = job.location
        existing.apply_url = job.apply_url
        existing.description_text = job.description_text
        existing.is_active = job.is_active
        existing.content_hash = job.content_hash
        existing.raw = job.raw
        updated += 1

    session.commit()
    return UpsertResult(inserted=inserted, updated=updated, skipped=skipped)
