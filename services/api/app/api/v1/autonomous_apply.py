"""Autonomous apply consent, preferences, queue, and campaigns."""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.application import Application
from app.models.autonomous_apply import ApplicationAttempt, ApplicationCampaign
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.autonomous_apply.adapters import list_capabilities
from app.modules.autonomous_apply.consent import (
    TERMS_VERSION,
    active_consent,
    consent_out,
    grant_consent,
    revoke_consent,
)
from app.modules.autonomous_apply.orchestrator import (
    cancel_one,
    cancel_pending,
    pause_all,
    process_application,
)
from app.modules.autonomous_apply.policy import evaluate
from app.modules.autonomous_apply.queue import enqueue_process_now
from app.modules.matching.engine import match_job_to_candidate

router = APIRouter(prefix="/autonomous-apply", tags=["autonomous-apply"])


class ConsentIn(BaseModel):
    channels: list[str] = Field(min_length=1)
    resume_and_profile_usage: bool = True
    permitted_job_categories: list[str] = Field(default_factory=lambda: ["*"])
    permitted_locations: list[str] = Field(default_factory=lambda: ["*"])
    salary_preferences: dict[str, Any] = Field(default_factory=dict)
    work_authorization_instructions: str = Field(min_length=1)
    daily_limit: int = Field(default=5, ge=1, le=50)
    monthly_limit: int = Field(default=40, ge=1, le=500)
    answer_generation_authorized: bool = False
    browser_automation_authorized: bool = False
    terms_version: str = TERMS_VERSION
    enable_autonomous_mode: bool = True


class PreferencesIn(BaseModel):
    application_mode: str = Field(pattern="^(assisted|autonomous)$")


class CampaignIn(BaseModel):
    name: str = Field(min_length=1, max_length=128)
    filters: dict[str, Any] = Field(default_factory=dict)
    daily_limit: int = Field(default=5, ge=1, le=50)
    monthly_limit: int = Field(default=40, ge=1, le=500)


@router.get("/capabilities")
def capabilities() -> dict[str, Any]:
    return {
        "data": list_capabilities(),
        "note": "submission=true only for adapters proven in controlled environments",
    }


@router.get("/consent")
def get_consent(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    return {
        "data": consent_out(active_consent(session, candidate.id)),
        "application_mode": candidate.application_mode,
        "paused": candidate.autonomous_apply_paused,
    }


@router.put("/consent")
def put_consent(
    body: ConsentIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    try:
        row = grant_consent(
            session,
            candidate=candidate,
            channels=body.channels,
            resume_and_profile_usage=body.resume_and_profile_usage,
            permitted_job_categories=body.permitted_job_categories,
            permitted_locations=body.permitted_locations,
            salary_preferences=body.salary_preferences,
            work_authorization_instructions=body.work_authorization_instructions,
            daily_limit=body.daily_limit,
            monthly_limit=body.monthly_limit,
            answer_generation_authorized=body.answer_generation_authorized,
            browser_automation_authorized=body.browser_automation_authorized,
            terms_version=body.terms_version,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if body.enable_autonomous_mode:
        candidate.application_mode = "autonomous"
        candidate.autonomous_apply_paused = False
    session.commit()
    return {"data": consent_out(row), "application_mode": candidate.application_mode}


@router.post("/consent/revoke")
def post_revoke(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = revoke_consent(session, candidate=candidate)
    n = cancel_pending(session, candidate=candidate)
    session.commit()
    return {"data": consent_out(row), "cancelled_pending": n}


@router.put("/preferences")
def put_preferences(
    body: PreferencesIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    if body.application_mode == "autonomous" and active_consent(session, candidate.id) is None:
        raise HTTPException(
            status_code=422,
            detail="Grant autonomous-apply consent before enabling autonomous mode",
        )
    candidate.application_mode = body.application_mode
    session.commit()
    return {"data": {"application_mode": candidate.application_mode}}


@router.post("/pause")
def post_pause(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    pause_all(session, candidate=candidate)
    session.commit()
    return {"ok": True, "paused": True}


@router.post("/resume")
def post_resume(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    if active_consent(session, candidate.id) is None:
        raise HTTPException(status_code=422, detail="Active consent required")
    candidate.autonomous_apply_paused = False
    if candidate.application_mode != "autonomous":
        candidate.application_mode = "autonomous"
    session.commit()
    return {"ok": True, "paused": False}


@router.post("/cancel-pending")
def post_cancel(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    n = cancel_pending(session, candidate=candidate)
    session.commit()
    return {"cancelled": n}


@router.get("/queue")
def get_queue(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    rows = session.scalars(
        select(Application)
        .where(
            Application.device_id == candidate.auth_sub,
            Application.application_mode == "autonomous",
        )
        .order_by(Application.updated_at.desc())
        .limit(50)
    ).all()
    data = []
    for r in rows:
        attempts = session.scalars(
            select(ApplicationAttempt)
            .where(ApplicationAttempt.application_id == r.id)
            .order_by(ApplicationAttempt.attempt_no.asc())
        ).all()
        attempt_rows = [
            {
                "id": str(a.id),
                "attempt_no": a.attempt_no,
                "adapter_id": a.adapter_id,
                "status": a.status,
                "error_class": a.error_class,
                "error_detail": a.error_detail,
                "provider_reference": a.provider_reference,
                "started_at": a.started_at.isoformat() if a.started_at else None,
                "finished_at": a.finished_at.isoformat() if a.finished_at else None,
            }
            for a in attempts
        ]
        job = session.get(Job, r.job_id)
        match: dict[str, Any] | None = None
        if job is not None:
            try:
                match = match_job_to_candidate(job, candidate).to_dict()
            except Exception:  # noqa: BLE001
                match = None
        snap = r.snapshot or {}
        data.append(
            {
                "id": str(r.id),
                "job_id": str(r.job_id),
                "job": {
                    "title": job.title if job else None,
                    "company_name": job.company_name if job else None,
                    "location": job.location if job else None,
                    "ownership": getattr(job, "ownership", None) if job else None,
                    "source": getattr(job, "source", None) if job else None,
                },
                "status": r.status,
                "adapter_id": r.adapter_id,
                "submission_channel": r.submission_channel,
                "provider_reference": r.provider_reference,
                "intent_source": r.intent_source,
                "policy_result": r.policy_result or {},
                "match": {
                    "overall_score": (match or {}).get("overall_score"),
                    "skills_matched": (match or {}).get("skills_matched"),
                    "skills_missing": (match or {}).get("skills_missing"),
                    "data_limitations": (match or {}).get("data_limitations"),
                }
                if match
                else None,
                "resume_snapshot": {
                    "resume_status": snap.get("resume_status"),
                    "resume_file_name": snap.get("resume_file_name"),
                    "resume_text_hash": snap.get("resume_text_hash"),
                    "snapshotted_at": snap.get("snapshotted_at"),
                },
                "execution": {
                    k: (r.execution or {}).get(k)
                    for k in (
                        "queued_at",
                        "prepared_at",
                        "submitting_at",
                        "needs_review",
                        "unresolved",
                        "last_error",
                        "fallback",
                        "stale_resume",
                        "retry_blocked",
                        "consent_checked_at",
                    )
                },
                "confirmed": r.confirmed,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
                "candidate_action": _candidate_action_hint(r.status, r.execution),
                "attempts": attempt_rows,
                "attempt_count": len(attempt_rows),
            }
        )
    return {
        "data": data,
        "paused": candidate.autonomous_apply_paused,
        "application_mode": candidate.application_mode,
    }


_HANDOFF_HINTS = {
    "captcha": "The employer's site asks for a CAPTCHA. Open it and submit; your answers are ready to copy.",
    "captcha_after_submit": "We filled the form, then the site asked for a CAPTCHA. Nothing was sent. Open it to finish.",
    "login": "The employer's site needs you to sign in. Open it to finish; your answers are ready to copy.",
    "unknown_required_field": "The form asks a question we can't answer for you. Open it to finish.",
    "validation_error_after_submit": "The form rejected an answer. Nothing was sent. Open it to check and finish.",
    "country_not_eligible": "This role is limited to countries you didn't list.",
    "work_country_unverified": "This role is limited to certain countries. Check you can work there, then apply.",
    "plan_inactive": "Autonomous apply needs an active plan. You can still apply yourself.",
    "consent_daily_limit": "You hit today's autonomous limit. Apply yourself or wait until tomorrow.",
}


def _candidate_action_hint(status: str, execution: dict | None = None) -> str:
    if status == "requires_human":
        for reason in (execution or {}).get("handoff_reasons") or []:
            if reason in _HANDOFF_HINTS:
                return _HANDOFF_HINTS[reason]
        return "We couldn't send this one for you. Open it to finish; your answers are ready to copy."
    return {
        "queued": "Waiting in queue — you can cancel before submission.",
        "preparing": "Preparing your package.",
        "ready": "Ready to submit.",
        "submitting": "Submitting now — do not cancel as undo.",
        "submitted_unconfirmed": "Sent — awaiting confirmation evidence.",
        "submission_unknown": "Outcome uncertain — we will not resubmit blindly.",
        "applied": "Confirmed applied — evidence on file.",
        "needs_candidate_review": "Your review is required before submit.",
        "requires_human": "Use assisted apply for this job.",
        "blocked_by_provider": "Employer site blocked automation — no bypass.",
        "failed_retryable": "Temporary failure — safe retry may be available.",
        "failed_permanent": "Could not submit — see details.",
        "cancelled": "Cancelled before submit.",
        "revoked": "Stopped because consent was revoked or paused.",
        "duplicate_prevented": "Already applied — duplicate blocked.",
    }.get(status, "See status details.")


@router.get("/applications/{application_id}")
def get_application_detail(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = session.get(Application, application_id)
    if row is None or row.device_id != candidate.auth_sub:
        raise HTTPException(status_code=404, detail="Application not found")
    if row.application_mode != "autonomous":
        raise HTTPException(status_code=404, detail="Application not found")
    attempts = session.scalars(
        select(ApplicationAttempt)
        .where(ApplicationAttempt.application_id == row.id)
        .order_by(ApplicationAttempt.attempt_no.asc())
    ).all()
    attempt_rows = [
        {
            "id": str(a.id),
            "attempt_no": a.attempt_no,
            "adapter_id": a.adapter_id,
            "status": a.status,
            "error_class": a.error_class,
            "error_detail": a.error_detail,
            "provider_reference": a.provider_reference,
            "response_meta": a.response_meta or {},
            "started_at": a.started_at.isoformat() if a.started_at else None,
            "finished_at": a.finished_at.isoformat() if a.finished_at else None,
        }
        for a in attempts
    ]
    job = session.get(Job, row.job_id)
    match: dict[str, Any] | None = None
    if job is not None:
        try:
            match = match_job_to_candidate(job, candidate).to_dict()
        except Exception:  # noqa: BLE001
            match = None
    snap = row.snapshot or {}
    return {
        "data": {
            "id": str(row.id),
            "job_id": str(row.job_id),
            "status": row.status,
            "adapter_id": row.adapter_id,
            "provider_reference": row.provider_reference,
            "attempts": attempt_rows,
            "attempt_count": len(attempt_rows),
            "job": {
                "title": job.title if job else None,
                "company_name": job.company_name if job else None,
            },
            "match": match,
            "resume_snapshot": {
                "resume_text_hash": snap.get("resume_text_hash"),
                "snapshotted_at": snap.get("snapshotted_at"),
            },
            "execution": row.execution or {},
            "updated_at": row.updated_at.isoformat() if row.updated_at else None,
            "candidate_action": _candidate_action_hint(row.status, row.execution),
        },
        "note": "Attempt rows reflect server audit only — not employer hiring decisions",
    }


@router.post("/applications/{application_id}/process")
def process_now(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = session.get(Application, application_id)
    if row is None or row.device_id != candidate.auth_sub:
        raise HTTPException(status_code=404, detail="Application not found")
    result = enqueue_process_now(session, application_id)
    return {"data": result}


@router.post("/applications/{application_id}/retry")
def retry_application(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = session.get(Application, application_id)
    if row is None or row.device_id != candidate.auth_sub:
        raise HTTPException(status_code=404, detail="Application not found")
    if row.status == "submission_unknown":
        raise HTTPException(
            status_code=422,
            detail="Cannot retry uncertain submissions — reconcile with evidence first",
        )
    if row.status not in ("failed_retryable", "needs_candidate_review", "ready"):
        raise HTTPException(status_code=422, detail=f"Cannot retry from status {row.status}")
    row.status = "queued"
    session.commit()
    result = enqueue_process_now(session, application_id)
    return {"data": result}


@router.post("/applications/{application_id}/cancel")
def cancel_application(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    result = cancel_one(session, candidate=candidate, application_id=application_id)
    if not result.get("ok") and result.get("detail") == "not_found":
        raise HTTPException(status_code=404, detail="Application not found")
    if not result.get("ok"):
        raise HTTPException(status_code=422, detail=result.get("detail") or "not_cancelable")
    session.commit()
    return {"data": result}


@router.get("/eligibility/{job_id}")
def eligibility(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    consent = active_consent(session, candidate.id)
    return {"data": evaluate(session, candidate=candidate, job=job, consent=consent)}


@router.post("/campaigns")
def create_campaign(
    body: CampaignIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    if active_consent(session, candidate.id) is None:
        raise HTTPException(status_code=422, detail="Active consent required")
    row = ApplicationCampaign(
        id=uuid4(),
        candidate_id=candidate.id,
        name=body.name,
        status="active",
        filters=body.filters,
        daily_limit=body.daily_limit,
        monthly_limit=body.monthly_limit,
    )
    session.add(row)
    session.commit()
    return {
        "data": {
            "id": str(row.id),
            "name": row.name,
            "status": row.status,
            "filters": row.filters,
            "daily_limit": row.daily_limit,
            "monthly_limit": row.monthly_limit,
        },
        "note": "Campaign stored; job selection runs against authorized preferences only",
    }


@router.get("/campaigns")
def list_campaigns(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    rows = session.scalars(
        select(ApplicationCampaign)
        .where(ApplicationCampaign.candidate_id == candidate.id)
        .order_by(ApplicationCampaign.created_at.desc())
    ).all()
    return {
        "data": [
            {
                "id": str(r.id),
                "name": r.name,
                "status": r.status,
                "filters": r.filters,
                "daily_limit": r.daily_limit,
                "monthly_limit": r.monthly_limit,
                "paused_at": r.paused_at.isoformat() if r.paused_at else None,
            }
            for r in rows
        ]
    }


@router.post("/campaigns/{campaign_id}/pause")
def pause_campaign(
    campaign_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from datetime import datetime, timezone

    row = session.get(ApplicationCampaign, campaign_id)
    if row is None or row.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Campaign not found")
    row.status = "paused"
    row.paused_at = datetime.now(timezone.utc)
    session.commit()
    return {"data": {"id": str(row.id), "status": row.status, "paused_at": row.paused_at.isoformat()}}


@router.post("/campaigns/{campaign_id}/resume")
def resume_campaign(
    campaign_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    row = session.get(ApplicationCampaign, campaign_id)
    if row is None or row.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if active_consent(session, candidate.id) is None:
        raise HTTPException(status_code=422, detail="Active consent required")
    row.status = "active"
    row.paused_at = None
    session.commit()
    return {"data": {"id": str(row.id), "status": row.status, "paused_at": None}}
