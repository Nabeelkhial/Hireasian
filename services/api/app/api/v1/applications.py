from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.autonomous_apply import _candidate_action_hint
from app.auth import (
    consume_application_quota,
    get_current_candidate,
    refund_application_quota,
)
from app.db import get_session
from app.models.application import Application
from app.models.ats import AtsApplication, AtsInterview
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.ats.interviews import interview_public_out
from app.modules.analytics import capture
from app.modules.applications.status import DEFAULT_CHANNEL, apply_status_transition
from app.modules.billing.plans import has_active_plan
from app.modules.profile.resume_ready import candidate_has_ready_resume
from app.modules.marketplace.events import emit_marketplace_event
from app.platform.outbox import enqueue_outbox
from app.platform.workflow import run_workflow

import app.workflows  # noqa: F401

router = APIRouter(tags=["applications"])

MODES = {"quick", "full"}
JOB_FRESHNESS_HOURS = 48


def _job_is_fresh(job: Job) -> bool:
    fetched = job.fetched_at
    if fetched is None:
        return False
    if fetched.tzinfo is None:
        fetched = fetched.replace(tzinfo=timezone.utc)
    return fetched >= datetime.now(timezone.utc) - timedelta(hours=JOB_FRESHNESS_HOURS)


class ApplicationAnswersIn(BaseModel):
    notice: str = ""
    work_auth: str = ""
    motivation: str = ""


class ApplicationCreateIn(BaseModel):
    job_id: UUID
    mode: str = Field(min_length=1)
    answers: ApplicationAnswersIn | None = None


class ApplicationJobSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    company_name: str
    location: str | None
    apply_url: str | None = None


class ApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    mode: str
    status: str
    submission_channel: str
    approved_at: datetime | None = None
    confirmed: bool = False
    created_at: datetime
    answers: dict[str, Any] = Field(default_factory=dict)
    package: dict[str, Any] = Field(default_factory=dict)


class ApplicationDetailOut(ApplicationOut):
    job: ApplicationJobSummary
    resume_markdown: str = ""
    next_step: str | None = None  # why autonomous apply handed this back, in plain words


class ApplicationListItem(ApplicationOut):
    job: ApplicationJobSummary


class ApplicationListResponse(BaseModel):
    data: list[ApplicationListItem]
    meta: dict[str, Any]


class ApplicationCreateResponse(BaseModel):
    data: ApplicationOut


class ApplicationDetailResponse(BaseModel):
    data: ApplicationDetailOut


class ApplicationPatchIn(BaseModel):
    status: str = Field(min_length=1)
    confirmed: bool | None = None
    package: dict[str, Any] | None = None


class ApplicationPatchResponse(BaseModel):
    data: ApplicationOut


class ApplicationResumeVersionIn(BaseModel):
    resume_version_id: UUID | None = None
    use_master: bool = False


def _to_out(row: Application) -> ApplicationOut:
    return ApplicationOut(
        id=row.id,
        job_id=row.job_id,
        mode=row.mode,
        status=row.status,
        submission_channel=row.submission_channel or DEFAULT_CHANNEL,
        approved_at=row.approved_at,
        confirmed=bool(row.confirmed),
        created_at=row.created_at,
        answers=row.answers or {},
        package=row.package or {},
    )


def _run_tailor(candidate: Candidate, job: Job, answers: dict[str, Any]) -> dict[str, Any]:
    result = run_workflow(
        "application.tailor",
        key=f"tailor:{candidate.id}:{job.id}",
        input={
            "candidate": {
                "id": str(candidate.id),
                "first": candidate.first,
                "last": candidate.last,
                "country": candidate.country,
            },
            "job": {
                "id": str(job.id),
                "title": job.title,
                "company_name": job.company_name,
                "location": job.location,
            },
            "facts": candidate.resume_facts or [],
            "answers": answers,
        },
    )
    return result.model_dump()


@router.post("/applications", response_model=ApplicationCreateResponse)
def create_application(
    body: ApplicationCreateIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ApplicationCreateResponse:
    if body.mode not in MODES:
        raise HTTPException(status_code=422, detail="Invalid mode")

    job = session.get(Job, body.job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    if not job.is_active:
        raise HTTPException(status_code=422, detail="Job is no longer open")
    if not _job_is_fresh(job):
        raise HTTPException(
            status_code=422,
            detail="Job may be closed — last seen more than 48 hours ago. Refresh and try another.",
        )

    owner = candidate.auth_sub
    existing = session.scalar(
        select(Application).where(
            Application.device_id == owner,
            Application.job_id == body.job_id,
        )
    )
    answers = body.answers.model_dump() if body.answers else {}
    if existing is not None:
        if answers:
            existing.answers = {**(existing.answers or {}), **answers}
            existing.package = _run_tailor(candidate, job, existing.answers or {})
            session.commit()
            session.refresh(existing)
        return ApplicationCreateResponse(data=_to_out(existing))

    if not candidate_has_ready_resume(candidate):
        raise HTTPException(
            status_code=422,
            detail="Add and confirm your resume before preparing an application",
        )
    if not has_active_plan(candidate):
        raise HTTPException(status_code=402, detail="Subscribe to prepare applications")
    consume_application_quota(candidate)

    try:
        package = _run_tailor(candidate, job, answers)
    except Exception as exc:
        refund_application_quota(candidate)
        session.commit()
        capture(
            "ai_failure",
            properties={"feature": "application.tailor", "error_type": type(exc).__name__},
        )
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ai_failed",
                "message": "AI tailoring failed. No credit was used — try again or use your original resume.",
            },
        ) from exc

    row = Application(
        id=uuid4(),
        device_id=owner,
        job_id=body.job_id,
        mode=body.mode,
        status="awaiting_approval",
        submission_channel=DEFAULT_CHANNEL,
        answers=answers,
        package=package,
    )
    session.add(row)
    enqueue_outbox(
        session,
        event_type="application.prepared",
        aggregate_type="application",
        aggregate_id=str(row.id),
        payload={
            "application_id": str(row.id),
            "job_id": str(body.job_id),
            "owner": owner,
            "channel": DEFAULT_CHANNEL,
            "has_package": True,
        },
    )
    emit_marketplace_event(
        session,
        event_name="application_started",
        actor_type="candidate",
        actor_id=candidate.id,
        candidate_id=candidate.id,
        job_id=body.job_id,
        idempotency_key=f"application_started:{row.id}",
        properties={"application_id": str(row.id), "mode": body.mode},
    )
    session.commit()
    session.refresh(row)
    capture(
        "application_prepared",
        properties={
            "job_id": str(body.job_id),
            "mode": body.mode,
            "ai_changes_count": len((package or {}).get("suggestions") or []),
        },
    )
    return ApplicationCreateResponse(data=_to_out(row))


@router.get("/applications", response_model=ApplicationListResponse)
def list_applications(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ApplicationListResponse:
    owner = candidate.auth_sub
    # Side effect: ensure 7-day unconfirmed nudges exist (idempotent; never auto-Applied).
    from app.modules.applications.confirmation_nudge import nudge_unconfirmed_applications

    nudge_meta = nudge_unconfirmed_applications(
        session, candidate_id=candidate.id, device_id=owner
    )

    rows = session.execute(
        select(Application, Job)
        .join(Job, Job.id == Application.job_id)
        .where(Application.device_id == owner)
        .order_by(Application.created_at.desc())
    ).all()

    data = [
        ApplicationListItem(
            id=app.id,
            job_id=app.job_id,
            mode=app.mode,
            status=app.status,
            submission_channel=app.submission_channel or DEFAULT_CHANNEL,
            approved_at=app.approved_at,
            confirmed=bool(app.confirmed),
            created_at=app.created_at,
            answers=app.answers or {},
            package=app.package or {},
            job=ApplicationJobSummary(
                title=job.title,
                company_name=job.company_name,
                location=job.location,
                apply_url=job.apply_url,
            ),
        )
        for app, job in rows
    ]
    unconfirmed = sum(1 for item in data if item.status == "submitted_unconfirmed")
    return ApplicationListResponse(
        data=data,
        meta={
            "count": len(data),
            "submitted_unconfirmed_count": unconfirmed,
            "confirmation_nudges": nudge_meta,
        },
    )


@router.get("/applications/{application_id}", response_model=ApplicationDetailResponse)
def get_application(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ApplicationDetailResponse:
    owner = candidate.auth_sub
    row = session.execute(
        select(Application, Job)
        .join(Job, Job.id == Application.job_id)
        .where(Application.id == application_id, Application.device_id == owner)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Application not found")
    app, job = row
    resume_md = candidate.resume_text or ""
    pkg = app.package or {}
    vid = pkg.get("resume_version_id")
    if vid and not pkg.get("use_master"):
        from app.modules.job_resume_tailoring.service import get_version_for_candidate

        try:
            version_uuid = UUID(str(vid))
        except (TypeError, ValueError):
            version_uuid = None
        if version_uuid is not None:
            ver = get_version_for_candidate(session, candidate, version_uuid)
            if ver is not None and ver.job_id == app.job_id and ver.markdown:
                resume_md = ver.markdown
    return ApplicationDetailResponse(
        data=ApplicationDetailOut(
            id=app.id,
            job_id=app.job_id,
            mode=app.mode,
            status=app.status,
            submission_channel=app.submission_channel or DEFAULT_CHANNEL,
            approved_at=app.approved_at,
            confirmed=bool(app.confirmed),
            created_at=app.created_at,
            answers=app.answers or {},
            package=app.package or {},
            job=ApplicationJobSummary(
                title=job.title,
                company_name=job.company_name,
                location=job.location,
                apply_url=job.apply_url,
            ),
            resume_markdown=resume_md,
            next_step=_candidate_action_hint(app.status, app.execution) if app.status == "requires_human" else None,
        )
    )


@router.put("/applications/{application_id}/resume-version")
def associate_application_resume_version(
    application_id: UUID,
    body: ApplicationResumeVersionIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Associate a job-specific resume version with an application. Does not submit."""
    from app.modules.job_resume_tailoring.service import get_version_for_candidate, version_public
    from app.modules.suggestion_mutes.service import muted_keys

    owner = candidate.auth_sub
    row = session.scalar(
        select(Application).where(
            Application.id == application_id,
            Application.device_id == owner,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Application not found")

    package = dict(row.package or {})
    if body.use_master or body.resume_version_id is None:
        package.pop("resume_version_id", None)
        package.pop("resume_version_status", None)
        package["use_master"] = True
        package["resume_source"] = "master"
        row.package = package
        session.add(row)
        session.commit()
        session.refresh(row)
        return {
            "data": _to_out(row),
            "note": "Application will use your master resume. Not submitted.",
        }

    ver = get_version_for_candidate(session, candidate, body.resume_version_id)
    if ver is None or ver.job_id != row.job_id:
        raise HTTPException(status_code=404, detail="Resume version not found for this job")
    if ver.status not in ("draft", "approved"):
        raise HTTPException(status_code=422, detail="Resume version is archived")

    package["resume_version_id"] = str(ver.id)
    package["resume_version_status"] = ver.status
    package["use_master"] = False
    package["resume_source"] = "job_specific_version"
    package["resume_version_label"] = ver.label
    row.package = package
    session.add(row)
    session.commit()
    session.refresh(row)
    return {
        "data": _to_out(row),
        "resume_version": version_public(
            ver,
            muted_keys(session, candidate, "tailor_suggestion", ver.job_id),
        ),
        "note": "Associated for preview/export only — application not submitted.",
    }


@router.get("/applications/{application_id}/interview-status")
def application_interview_status(
    application_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    owner = candidate.auth_sub
    app_row = session.scalar(
        select(Application).where(
            Application.id == application_id,
            Application.device_id == owner,
        )
    )
    if app_row is None:
        raise HTTPException(status_code=404, detail="Application not found")

    ats = session.scalar(
        select(AtsApplication).where(
            AtsApplication.job_id == app_row.job_id,
            AtsApplication.candidate_id == candidate.id,
        )
    )
    if ats is None:
        return {
            "data": {
                "application_id": str(application_id),
                "has_interview": False,
                "interviews": [],
            }
        }

    rows = session.scalars(
        select(AtsInterview)
        .where(AtsInterview.ats_application_id == ats.id)
        .order_by(AtsInterview.scheduled_at.desc())
    ).all()
    public_rows = [interview_public_out(r) for r in rows]
    active = [r for r in rows if r.status == "scheduled" and r.scheduled_at is not None]
    return {
        "data": {
            "application_id": str(application_id),
            "has_interview": len(active) > 0,
            "interviews": public_rows,
        },
        "note": "Employer internal notes are not included",
    }


@router.patch("/applications/{application_id}", response_model=ApplicationPatchResponse)
def patch_application(
    application_id: UUID,
    body: ApplicationPatchIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ApplicationPatchResponse:
    owner = candidate.auth_sub
    row = session.scalar(
        select(Application).where(
            Application.id == application_id,
            Application.device_id == owner,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Application not found")

    apply_status_transition(row, new_status=body.status, confirmed=body.confirmed)
    if body.confirmed is True:
        row.confirmed = True
    if body.package is not None:
        row.package = body.package

    enqueue_outbox(
        session,
        event_type="application.status_changed",
        aggregate_type="application",
        aggregate_id=str(row.id),
        payload={"application_id": str(row.id), "status": row.status},
    )
    session.commit()
    session.refresh(row)
    if row.status == "applied":
        capture(
            "application_confirmed",
            properties={
                "job_id": str(row.job_id),
                "proof": "user" if body.confirmed else "unknown",
            },
        )
    return ApplicationPatchResponse(data=_to_out(row))
