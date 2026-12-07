"""Persist / load Job-Specific Resume Intelligence snapshots."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.models.job import Job
from app.models.job_resume_intelligence import JobResumeAnalysisSnapshot
from app.modules.job_specific_ri.analyze import analyze_job_resume
from app.modules.job_specific_ri.requirements import job_description_fingerprint
from app.modules.job_specific_ri.versions import (
    COVERAGE_VERSION,
    ENGINE_VERSION,
    EVIDENCE_MAP_VERSION,
    REQUIREMENT_EXTRACTION_VERSION,
)
from app.modules.resume_intelligence_v2.analyze import facts_fingerprint
from app.modules.resume_intelligence_v2.service import _latest_reviews, reviews_fingerprint


def _recency_order():
    return (
        JobResumeAnalysisSnapshot.created_at.desc(),
        JobResumeAnalysisSnapshot.id.desc(),
    )


def _next_created_at(session: Session, candidate_id: UUID, job_id: UUID) -> datetime:
    now = datetime.now(timezone.utc)
    latest = session.scalar(
        select(JobResumeAnalysisSnapshot)
        .where(
            JobResumeAnalysisSnapshot.candidate_id == candidate_id,
            JobResumeAnalysisSnapshot.job_id == job_id,
        )
        .order_by(*_recency_order())
        .limit(1)
    )
    if latest is not None and latest.created_at is not None:
        prior = latest.created_at
        if prior.tzinfo is None:
            prior = prior.replace(tzinfo=timezone.utc)
        if prior >= now:
            return prior + timedelta(microseconds=1)
    return now


def _insert(
    session: Session,
    candidate: Candidate,
    job: Job,
    facts_fp: str,
    job_fp: str,
    reviews: dict[str, str],
    payload: dict[str, Any],
) -> JobResumeAnalysisSnapshot:
    rev_fp = reviews_fingerprint(reviews)
    row = JobResumeAnalysisSnapshot(
        id=uuid4(),
        candidate_id=candidate.id,
        job_id=job.id,
        engine_version=ENGINE_VERSION,
        requirement_extraction_version=REQUIREMENT_EXTRACTION_VERSION,
        evidence_map_version=EVIDENCE_MAP_VERSION,
        coverage_version=COVERAGE_VERSION,
        source_facts_revision=facts_fp,
        job_description_revision=job_fp,
        reviews_revision=rev_fp,
        status="complete",
        result={},
        improvement_decisions={},
        created_at=_next_created_at(session, candidate.id, job.id),
    )
    payload = dict(payload)
    payload["snapshot_id"] = str(row.id)
    row.result = payload
    try:
        with session.begin_nested():
            session.add(row)
            session.flush()
    except IntegrityError:
        existing = session.scalar(
            select(JobResumeAnalysisSnapshot)
            .where(
                JobResumeAnalysisSnapshot.candidate_id == candidate.id,
                JobResumeAnalysisSnapshot.job_id == job.id,
                JobResumeAnalysisSnapshot.source_facts_revision == facts_fp,
                JobResumeAnalysisSnapshot.job_description_revision == job_fp,
                JobResumeAnalysisSnapshot.engine_version == ENGINE_VERSION,
                JobResumeAnalysisSnapshot.reviews_revision == rev_fp,
                JobResumeAnalysisSnapshot.coverage_version == COVERAGE_VERSION,
            )
            .order_by(*_recency_order())
            .limit(1)
        )
        if existing is None:
            raise
        return existing
    return row


def analyze_and_store(
    session: Session,
    candidate: Candidate,
    job: Job,
    *,
    force: bool = False,
) -> JobResumeAnalysisSnapshot:
    facts_fp = facts_fingerprint(candidate.resume_facts or [])
    job_fp = job_description_fingerprint(job)
    reviews = _latest_reviews(session, candidate.id)
    rev_fp = reviews_fingerprint(reviews)

    if not force:
        existing = session.scalar(
            select(JobResumeAnalysisSnapshot)
            .where(
                JobResumeAnalysisSnapshot.candidate_id == candidate.id,
                JobResumeAnalysisSnapshot.job_id == job.id,
                JobResumeAnalysisSnapshot.source_facts_revision == facts_fp,
                JobResumeAnalysisSnapshot.job_description_revision == job_fp,
                JobResumeAnalysisSnapshot.engine_version == ENGINE_VERSION,
                JobResumeAnalysisSnapshot.reviews_revision == rev_fp,
                JobResumeAnalysisSnapshot.coverage_version == COVERAGE_VERSION,
            )
            .order_by(*_recency_order())
            .limit(1)
        )
        if existing is not None:
            return existing

    payload = analyze_job_resume(
        candidate_id=str(candidate.id),
        job=job,
        facts=candidate.resume_facts or [],
        prior_skill_reviews=reviews,
        job_id=str(job.id),
    )
    return _insert(session, candidate, job, facts_fp, job_fp, reviews, payload)


def list_snapshots(
    session: Session,
    candidate: Candidate,
    job: Job,
    *,
    limit: int = 20,
) -> list[JobResumeAnalysisSnapshot]:
    lim = max(1, min(int(limit), 100))
    return list(
        session.scalars(
            select(JobResumeAnalysisSnapshot)
            .where(
                JobResumeAnalysisSnapshot.candidate_id == candidate.id,
                JobResumeAnalysisSnapshot.job_id == job.id,
            )
            .order_by(*_recency_order())
            .limit(lim)
        ).all()
    )


def get_snapshot_for_candidate(
    session: Session,
    candidate: Candidate,
    job: Job,
    snapshot_id: UUID,
) -> JobResumeAnalysisSnapshot | None:
    return session.scalar(
        select(JobResumeAnalysisSnapshot).where(
            JobResumeAnalysisSnapshot.id == snapshot_id,
            JobResumeAnalysisSnapshot.candidate_id == candidate.id,
            JobResumeAnalysisSnapshot.job_id == job.id,
        )
    )


def apply_improvement_decision(
    session: Session,
    candidate: Candidate,
    job: Job,
    *,
    improvement_id: str,
    decision: str,
) -> JobResumeAnalysisSnapshot:
    if decision not in ("accept", "reject", "edit"):
        raise ValueError("decision must be accept, reject, or edit")
    row = analyze_and_store(session, candidate, job, force=False)
    decisions = dict(row.improvement_decisions or {})
    decisions[improvement_id] = decision
    row.improvement_decisions = decisions
    # Mirror into result for API consumers without mutating facts
    result = dict(row.result or {})
    result["improvement_decisions"] = decisions
    for imp in result.get("improvements") or []:
        if imp.get("improvement_id") == improvement_id:
            imp["candidate_decision"] = decision
            imp["note"] = (
                "Decision recorded only — resume facts were not changed. "
                "Edit facts via the resume review flow if you want the change on your profile."
            )
    row.result = result
    session.add(row)
    session.flush()
    return row


def improvement_ids(row: JobResumeAnalysisSnapshot) -> set[str]:
    return {
        str(i["improvement_id"])
        for i in (row.result or {}).get("improvements") or []
        if i.get("improvement_id")
    }


def snapshot_public(
    row: JobResumeAnalysisSnapshot,
    *,
    match_1_0: dict[str, Any] | None = None,
    muted: set[str] | None = None,
) -> dict[str, Any]:
    data = dict(row.result or {})
    muted_ids = muted or set()
    data["improvements"] = [
        {**imp, "muted": imp.get("improvement_id") in muted_ids}
        for imp in data.get("improvements") or []
    ]
    data["improvement_muted_ids"] = sorted(
        i["improvement_id"] for i in data["improvements"] if i["muted"]
    )
    data["snapshot_id"] = str(row.id)
    data["job_id"] = str(row.job_id)
    data["candidate_id"] = str(row.candidate_id)
    data["stored_at"] = row.created_at.isoformat() if row.created_at else None
    data["improvement_decisions"] = dict(row.improvement_decisions or {})
    data["job_analysis_version"] = row.engine_version
    data["overall_jsri_score"] = None
    if match_1_0 is not None:
        data["match_1_0"] = match_1_0
    return data
