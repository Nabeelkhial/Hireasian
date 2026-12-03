from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import Job
from app.models.job_source import JobSource
from hireasian_ingestion.fingerprint import (
    normalize_company,
    soft_match_key,
    title_token_jaccard,
)
from hireasian_ingestion.urls import normalize_url


class MatchLayer(str, Enum):
    EXACT_SOURCE = "exact_source"
    CANONICAL_URL = "canonical_url"
    FINGERPRINT = "fingerprint"
    NEAR_DUPLICATE = "near_duplicate"
    NONE = "none"


@dataclass(frozen=True)
class DedupeMatch:
    job: Job | None
    layer: MatchLayer
    should_merge: bool
    note: str = ""


def find_existing(
    session: Session,
    *,
    source: str,
    external_id: str,
    apply_url: str,
    source_url: str | None,
    fingerprint: str,
    title: str,
    company_name: str,
    location: str | None,
) -> DedupeMatch:
    """Layered dedupe lookup. Near-duplicates are flagged but not auto-merged."""

    # Layer 1a: exact source + source_job_id via JobSource
    src_row = session.scalar(
        select(JobSource).where(
            JobSource.source == source,
            JobSource.source_job_id == external_id,
        )
    )
    if src_row is not None:
        job = session.get(Job, src_row.job_id)
        if job is not None:
            return DedupeMatch(job, MatchLayer.EXACT_SOURCE, True, "job_sources identity")

    # Layer 1b: legacy unique on jobs.source + jobs.external_id
    job = session.scalar(
        select(Job).where(Job.source == source, Job.external_id == external_id)
    )
    if job is not None:
        return DedupeMatch(job, MatchLayer.EXACT_SOURCE, True, "jobs identity")

    canonical = normalize_url(apply_url) or normalize_url(source_url)
    if canonical:
        # Layer 2: canonical URL on jobs or job_sources
        by_url = session.scalar(select(Job).where(Job.canonical_url == canonical))
        if by_url is not None:
            return DedupeMatch(by_url, MatchLayer.CANONICAL_URL, True, "canonical_url on job")
        src_url_row = session.scalar(
            select(JobSource).where(JobSource.canonical_url == canonical)
        )
        if src_url_row is not None:
            job = session.get(Job, src_url_row.job_id)
            if job is not None:
                return DedupeMatch(job, MatchLayer.CANONICAL_URL, True, "canonical_url on source")

    # Layer 3: content fingerprint
    by_fp = session.scalar(select(Job).where(Job.fingerprint == fingerprint))
    if by_fp is not None:
        # Require same normalized company to avoid rare hash collisions across employers
        if normalize_company(by_fp.company_name) == normalize_company(company_name):
            return DedupeMatch(by_fp, MatchLayer.FINGERPRINT, True, "content fingerprint")

    # Layer 4: near-duplicate — same company + high title overlap + same soft key
    soft = soft_match_key(title=title, company_name=company_name, location=location)
    # Soft key alone is not stored; scan recent same-company actives (bounded)
    candidates = session.scalars(
        select(Job)
        .where(Job.company_name.ilike(company_name.strip()))
        .limit(50)
    ).all()
    for cand in candidates:
        if normalize_company(cand.company_name) != normalize_company(company_name):
            continue
        jaccard = title_token_jaccard(title, cand.title)
        if jaccard >= 0.85:
            cand_soft = soft_match_key(
                title=cand.title,
                company_name=cand.company_name,
                location=cand.location,
            )
            if cand_soft == soft and jaccard < 1.0:
                # Distinct requisitions can share titles — do not auto-merge
                return DedupeMatch(
                    cand,
                    MatchLayer.NEAR_DUPLICATE,
                    False,
                    f"near_duplicate jaccard={jaccard:.2f}",
                )
            if jaccard >= 0.95 and normalize_url(cand.apply_url) == canonical and canonical:
                return DedupeMatch(cand, MatchLayer.NEAR_DUPLICATE, True, "near+same url")

    return DedupeMatch(None, MatchLayer.NONE, False)
