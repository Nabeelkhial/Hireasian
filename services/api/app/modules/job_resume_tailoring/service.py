"""Persist job-specific resume versions and apply candidate-controlled suggestions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.models.job import Job
from app.models.job_resume_version import JobResumeVersion
from app.modules.job_resume_tailoring.apply import apply_suggestion_decision
from app.modules.job_resume_tailoring.diff import diff_tokens
from app.modules.job_resume_tailoring.document import clone_master_document
from app.modules.job_resume_tailoring.suggestions import build_suggestions
from app.modules.job_resume_tailoring.versions import (
    SUGGESTION_RULESET_VERSION,
    TAILORING_ENGINE_VERSION,
)
from app.modules.job_specific_ri.requirements import job_description_fingerprint
from app.modules.job_specific_ri.service import analyze_and_store as jsri_analyze_and_store
from app.modules.job_specific_ri.service import snapshot_public as jsri_snapshot_public
from app.modules.profile.resume_generate import render_markdown
from app.modules.resume_intelligence_v2.analyze import facts_fingerprint


def _recency():
    return (JobResumeVersion.updated_at.desc(), JobResumeVersion.id.desc())


def _enrich_suggestion(s: dict[str, Any], muted: set[str]) -> dict[str, Any]:
    out = dict(s)
    out["diff_tokens"] = diff_tokens(s.get("original_text"), s.get("proposed_text"))
    if s.get("final_text") is not None:
        out["final_diff_tokens"] = diff_tokens(s.get("original_text"), s.get("final_text"))
    out["muted"] = s.get("suggestion_id") in muted
    return out


def version_public(row: JobResumeVersion, muted: set[str] | None = None) -> dict[str, Any]:
    muted_ids = muted or set()
    suggestions = [_enrich_suggestion(s, muted_ids) for s in (row.suggestions or [])]
    pending = [s for s in suggestions if s.get("status") == "pending" and not s["muted"]]
    muted_suggestions = [s for s in suggestions if s.get("status") == "pending" and s["muted"]]
    decided = [s for s in suggestions if s.get("status") != "pending"]
    return {
        "version_id": str(row.id),
        "candidate_id": str(row.candidate_id),
        "job_id": str(row.job_id),
        "jsri_snapshot_id": str(row.jsri_snapshot_id) if row.jsri_snapshot_id else None,
        "status": row.status,
        "label": row.label,
        "tailoring_engine_version": row.tailoring_engine_version,
        "suggestion_ruleset_version": row.suggestion_ruleset_version,
        "source_facts_revision": row.source_facts_revision,
        "job_description_revision": row.job_description_revision,
        "document": row.document or {},
        "markdown": row.markdown,
        "suggestions": suggestions,
        "pending_suggestions": pending,
        "muted_suggestions": muted_suggestions,
        "decided_suggestions": decided,
        "counts": {
            "pending": len(pending),
            "decided": len(decided),
            "muted": len(muted_suggestions),
        },
        "decisions": row.decisions or {},
        "change_history": row.change_history or [],
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "approved_at": row.approved_at.isoformat() if row.approved_at else None,
        "note": (
            "Job-specific version — does not overwrite your master resume until you explicitly promote it."
        ),
    }


def get_version_for_candidate(
    session: Session, candidate: Candidate, version_id: UUID
) -> JobResumeVersion | None:
    return session.scalar(
        select(JobResumeVersion).where(
            JobResumeVersion.id == version_id,
            JobResumeVersion.candidate_id == candidate.id,
        )
    )


def list_versions(
    session: Session, candidate: Candidate, job: Job, *, limit: int = 20
) -> list[JobResumeVersion]:
    lim = max(1, min(int(limit), 50))
    return list(
        session.scalars(
            select(JobResumeVersion)
            .where(
                JobResumeVersion.candidate_id == candidate.id,
                JobResumeVersion.job_id == job.id,
            )
            .order_by(*_recency())
            .limit(lim)
        ).all()
    )


def create_or_get_draft(
    session: Session,
    candidate: Candidate,
    job: Job,
    *,
    force_new: bool = False,
) -> JobResumeVersion:
    """Create a draft tailored version from master + JSRI suggestions."""
    facts_fp = facts_fingerprint(candidate.resume_facts or [])
    job_fp = job_description_fingerprint(job)

    if not force_new:
        existing = session.scalar(
            select(JobResumeVersion)
            .where(
                JobResumeVersion.candidate_id == candidate.id,
                JobResumeVersion.job_id == job.id,
                JobResumeVersion.status == "draft",
                JobResumeVersion.source_facts_revision == facts_fp,
                JobResumeVersion.job_description_revision == job_fp,
                JobResumeVersion.tailoring_engine_version == TAILORING_ENGINE_VERSION,
                JobResumeVersion.label == "draft",
            )
            .order_by(*_recency())
            .limit(1)
        )
        if existing is not None:
            return existing

    jsri_row = jsri_analyze_and_store(session, candidate, job, force=False)
    jsri = jsri_snapshot_public(jsri_row)

    document = clone_master_document(candidate)
    suggestions = build_suggestions(
        document=document,
        facts=candidate.resume_facts or [],
        jsri=jsri,
        job_title=str(job.title or ""),
    )
    md = render_markdown(candidate, document)

    # Unique label if draft already exists for same fingerprints (force_new)
    label = "draft"
    if force_new:
        label = f"draft-{uuid4().hex[:8]}"

    row = JobResumeVersion(
        id=uuid4(),
        candidate_id=candidate.id,
        job_id=job.id,
        jsri_snapshot_id=jsri_row.id,
        status="draft",
        label=label,
        tailoring_engine_version=TAILORING_ENGINE_VERSION,
        suggestion_ruleset_version=SUGGESTION_RULESET_VERSION,
        source_facts_revision=facts_fp,
        job_description_revision=job_fp,
        document=document,
        markdown=md,
        suggestions=suggestions,
        change_history=[],
        decisions={},
    )
    session.add(row)
    session.flush()
    return row


def decide_suggestion(
    session: Session,
    candidate: Candidate,
    version: JobResumeVersion,
    *,
    suggestion_id: str,
    decision: str,
    edited_text: str | None = None,
) -> JobResumeVersion:
    if version.candidate_id != candidate.id:
        raise PermissionError("not owner")
    if version.status == "archived":
        raise ValueError("Cannot edit an archived version")

    suggestions = list(version.suggestions or [])
    match = next((s for s in suggestions if s.get("suggestion_id") == suggestion_id), None)
    if match is None:
        raise ValueError("Suggestion not found")
    if match.get("status") not in (None, "pending"):
        raise ValueError("Suggestion already decided")

    jsri_reqs = None
    document, history = apply_suggestion_decision(
        document=version.document or {},
        suggestion=match,
        decision=decision,
        edited_text=edited_text,
        facts=candidate.resume_facts or [],
        jsri_requirements=jsri_reqs,
    )

    match = dict(match)
    match["status"] = decision
    match["candidate_decision"] = decision
    if edited_text is not None:
        match["edited_text"] = edited_text
    if decision == "reject":
        match["final_text"] = match.get("original_text")
    else:
        match["final_text"] = edited_text or match.get("proposed_text")

    new_suggestions = [
        match if s.get("suggestion_id") == suggestion_id else s for s in suggestions
    ]
    decisions = dict(version.decisions or {})
    decisions[suggestion_id] = decision
    history_list = list(version.change_history or [])
    history_list.append(history)

    version.document = document
    version.markdown = render_markdown(candidate, document)
    version.suggestions = new_suggestions
    version.decisions = decisions
    version.change_history = history_list
    version.updated_at = datetime.now(timezone.utc)
    # Keep draft until explicit approve
    if version.status == "approved":
        # Edits after approve create a new draft lineage — demote to draft
        version.status = "draft"
        version.approved_at = None
    session.add(version)
    session.flush()
    return version


def approve_version(
    session: Session, candidate: Candidate, version: JobResumeVersion
) -> JobResumeVersion:
    if version.candidate_id != candidate.id:
        raise PermissionError("not owner")
    version.status = "approved"
    version.approved_at = datetime.now(timezone.utc)
    version.updated_at = version.approved_at
    # Archive other approved for same job? Keep history — only mark this approved
    session.add(version)
    session.flush()
    return version


def refresh_markdown(session: Session, candidate: Candidate, version: JobResumeVersion) -> JobResumeVersion:
    version.markdown = render_markdown(candidate, version.document or {})
    session.add(version)
    session.flush()
    return version
