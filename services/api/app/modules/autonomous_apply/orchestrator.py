"""Application orchestrator — intent → prepare → submit → verify."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import can_prepare_application, reset_application_window
from app.models.application import Application
from app.models.autonomous_apply import ApplicationAttempt
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.analytics import capture
from app.modules.applications.status import (
    CANCELABLE_AUTONOMOUS,
    NON_CANCELABLE_AFTER_SUBMIT,
    apply_status_transition,
)
from app.modules.autonomous_apply.adapters import get_adapter, select_adapter
from app.modules.autonomous_apply.consent import active_consent
from app.modules.autonomous_apply.policy import evaluate
from app.modules.autonomous_apply.prepare import build_snapshot, run_prepare
from app.modules.autonomous_apply import throttle
from app.modules.marketplace.events import emit_marketplace_event
from app.platform.outbox import enqueue_outbox

logger = logging.getLogger(__name__)


def _now() -> datetime:
    return datetime.now(timezone.utc)


# Right swipes blocked only by these go to the "Finish these" hand-off queue (status
# requires_human) instead of being dropped. Decision 2026-12-07.
HANDOFF_REASONS = frozenset({
    "consent_missing_or_revoked",
    "consent_daily_limit",
    "consent_monthly_limit",
    "plan_inactive",
    "quota_exhausted",
    "adapter_unsupported",
    "adapter_submission_blocked",
    "work_country_unverified",  # we can't tell if they may work there: they decide
})


def _is_handoff(reasons: list[str]) -> bool:
    return bool(reasons) and set(reasons) <= HANDOFF_REASONS


def handoff(
    session: Session,
    *,
    candidate: Candidate,
    job: Job,
    reasons: list[str],
    row: Application | None = None,
    intent_source: str = "swipe",
) -> dict[str, Any]:
    """Park the job in "Finish these" with the candidate's details ready to copy."""
    from app.modules.autonomous_apply.adapters import assisted_fallback_reason

    if row is None:
        row = session.scalar(
            select(Application).where(Application.device_id == candidate.auth_sub, Application.job_id == job.id)
        )
    if row is None:
        row = Application(
            id=uuid4(), device_id=candidate.auth_sub, job_id=job.id, mode="full",
            submission_channel="assisted", application_mode="autonomous", intent_source=intent_source,
            answers={}, package={}, snapshot={}, execution={},
        )
        session.add(row)
    elif row.status in ("applied", "submitted_unconfirmed", "submitting", "submission_unknown"):
        return {"enqueued": False, "reason": "duplicate_or_in_flight", "application_id": str(row.id)}
    row.status = "requires_human"
    # ponytail: hand-off carries the profile snapshot, not adapter-specific answers; the
    # assisted flow prepares those when the candidate opens it.
    row.snapshot = row.snapshot or build_snapshot(candidate, job)
    row.execution = {
        **(row.execution or {}),
        "handoff_reasons": reasons,
        "handoff_at": _now().isoformat(),
        "fallback": assisted_fallback_reason(job),
    }
    session.flush()
    capture("autonomous_apply_handoff", properties={"job_id": str(job.id), "reasons": ",".join(reasons)})
    return {"enqueued": False, "handoff": True, "reason": "handoff", "reasons": reasons,
            "application_id": str(row.id), "status": row.status}


def enqueue_from_swipe(
    session: Session,
    *,
    candidate: Candidate,
    job_id: UUID,
    decision: str,
) -> dict[str, Any]:
    """Single-swipe autonomous intent. Never treats swipe as consent."""
    if decision not in ("interested", "priority"):
        return {"enqueued": False, "reason": "decision_not_apply_intent"}
    if candidate.application_mode != "autonomous":
        return {"enqueued": False, "reason": "application_mode_assisted"}

    job = session.get(Job, job_id)
    if job is None:
        return {"enqueued": False, "reason": "job_not_found"}

    consent = active_consent(session, candidate.id)
    policy = evaluate(session, candidate=candidate, job=job, consent=consent)
    if not policy["eligible"] and _is_handoff(policy["reasons"]):
        return {**handoff(session, candidate=candidate, job=job, reasons=policy["reasons"]), "policy": policy}
    if not policy["eligible"]:
        return {
            "enqueued": False,
            "reason": "ineligible",
            "policy": policy,
        }

    return create_and_queue(
        session,
        candidate=candidate,
        job=job,
        consent_id=consent.id if consent else None,
        intent_source="swipe",
        policy=policy,
    )


def create_and_queue(
    session: Session,
    *,
    candidate: Candidate,
    job: Job,
    consent_id: UUID | None,
    intent_source: str,
    policy: dict[str, Any],
) -> dict[str, Any]:
    owner = candidate.auth_sub
    existing = session.scalar(
        select(Application).where(Application.device_id == owner, Application.job_id == job.id)
    )
    if existing is not None and existing.status in (
        "applied",
        "submitted_unconfirmed",
        "submitting",
        "queued",
        "preparing",
    ):
        return {
            "enqueued": False,
            "reason": "duplicate_or_in_flight",
            "application_id": str(existing.id),
            "status": existing.status,
        }

    # Quota is checked here but only spent when the employer confirms (decision 2026-12-07).
    if not can_prepare_application(candidate):
        return handoff(session, candidate=candidate, job=job, reasons=["quota_exhausted"],
                       row=existing, intent_source=intent_source)

    adapter_id = policy.get("adapter_id")
    if existing is None:
        row = Application(
            id=uuid4(),
            device_id=owner,
            job_id=job.id,
            mode="full",
            status="queued",
            submission_channel=adapter_id or "partner_api",
            application_mode="autonomous",
            consent_id=consent_id,
            policy_result=policy,
            intent_source=intent_source,
            adapter_id=adapter_id,
            answers={},
            package={},
            snapshot={},
            execution={"queued_at": _now().isoformat()},
        )
        session.add(row)
    else:
        row = existing
        row.status = "queued"
        row.application_mode = "autonomous"
        row.consent_id = consent_id
        row.policy_result = policy
        row.intent_source = intent_source
        row.adapter_id = adapter_id
        row.submission_channel = adapter_id or row.submission_channel
        row.execution = {**(row.execution or {}), "queued_at": _now().isoformat()}

    enqueue_outbox(
        session,
        event_type="application.autonomous_enqueued",
        payload={"application_id": str(row.id), "job_id": str(job.id)},
        aggregate_type="application",
        aggregate_id=str(row.id),
    )
    emit_marketplace_event(
        session,
        event_name="application_started",
        actor_type="candidate",
        actor_id=str(candidate.id),
        job_id=job.id,
        idempotency_key=f"auto_start:{row.id}",
        properties={"intent": intent_source, "adapter": adapter_id},
    )
    session.flush()
    capture(
        "autonomous_apply_enqueued",
        properties={"job_id": str(job.id), "adapter": adapter_id or ""},
    )
    return {
        "enqueued": True,
        "application_id": str(row.id),
        "status": row.status,
        "policy": policy,
    }


def process_application(session: Session, application_id: UUID) -> dict[str, Any]:
    row = session.get(Application, application_id)
    if row is None:
        return {"ok": False, "detail": "missing"}
    if row.status not in ("queued", "preparing", "ready", "failed_retryable"):
        return {"ok": False, "detail": f"skip_status:{row.status}"}

    candidate = session.scalar(select(Candidate).where(Candidate.auth_sub == row.device_id))
    job = session.get(Job, row.job_id)
    if candidate is None or job is None:
        row.status = "failed_permanent"
        row.execution = {**(row.execution or {}), "error": "candidate_or_job_missing"}
        return {"ok": False, "detail": "candidate_or_job_missing"}

    consent = active_consent(session, candidate.id)
    if consent is None or consent.revoked_at is not None or candidate.autonomous_apply_paused:
        row.status = "revoked" if consent and consent.revoked_at else "cancelled"
        return {"ok": False, "detail": "consent_inactive"}

    policy = evaluate(session, candidate=candidate, job=job, consent=consent)
    row.policy_result = policy
    if not policy["eligible"] and row.status in ("queued", "preparing"):
        # Already created — mark needs review / cancelled with reasons
        if _is_handoff(policy["reasons"]):
            handoff(session, candidate=candidate, job=job, reasons=policy["reasons"], row=row)
            return {"ok": False, "detail": "requires_human", "policy": policy}
        row.status = "cancelled"
        return {"ok": False, "detail": "became_ineligible", "policy": policy}

    adapter = get_adapter(row.adapter_id or "") or select_adapter(
        job, allowed_channels=list(consent.channels or [])
    )
    if adapter is None:
        row.status = "requires_human"
        return {"ok": False, "detail": "no_adapter"}

    row.status = "preparing"
    row.adapter_id = adapter.adapter_id
    session.flush()

    schema = adapter.get_application_schema(job)
    prepared = run_prepare(candidate=candidate, job=job, consent=consent, schema=schema)
    row.snapshot = prepared["snapshot"]
    row.package = prepared["package"]
    row.answers = prepared["prepared"]["answers"]
    row.execution = {
        **(row.execution or {}),
        "prepared_at": _now().isoformat(),
        "provenance": prepared["prepared"].get("provenance"),
        "confidence": prepared["prepared"].get("confidence"),
        "unresolved": prepared["prepared"].get("unresolved"),
        "needs_review": prepared["prepared"].get("needs_review"),
    }

    if prepared["prepared"].get("needs_review"):
        row.status = "needs_candidate_review"
        session.flush()
        return {"ok": True, "status": row.status, "needs_review": prepared["prepared"]["needs_review"]}

    row.status = "ready"
    payload = adapter.prepare_submission(row, row.snapshot, row.answers)
    validation = adapter.validate_submission(payload, schema)
    if not validation.get("ok"):
        row.status = "needs_candidate_review"
        row.execution = {**(row.execution or {}), "validation": validation}
        session.flush()
        return {"ok": True, "status": row.status, "validation": validation}

    return _submit(session, row=row, candidate=candidate, adapter=adapter, payload=payload)


def _submit(
    session: Session,
    *,
    row: Application,
    candidate: Candidate,
    adapter: Any,
    payload: dict[str, Any],
) -> dict[str, Any]:
    # Phase 22 — re-check consent / mode / job immediately before provider call.
    consent = active_consent(session, candidate.id)
    if (
        candidate.application_mode != "autonomous"
        or candidate.autonomous_apply_paused
        or consent is None
        or consent.revoked_at is not None
    ):
        row.status = "revoked" if consent and consent.revoked_at else "cancelled"
        row.execution = {
            **(row.execution or {}),
            "pre_submit_blocked": "consent_or_mode_inactive",
            "consent_checked_at": _now().isoformat(),
        }
        session.flush()
        return {"ok": False, "detail": "consent_inactive_pre_submit", "status": row.status}

    job = session.get(Job, row.job_id)
    if job is None or not job.is_active:
        row.status = "failed_permanent"
        row.execution = {**(row.execution or {}), "pre_submit_blocked": "job_inactive"}
        session.flush()
        return {"ok": False, "detail": "job_inactive", "status": row.status}

    # Stale resume policy: material resume hash change → candidate review (do not submit).
    live = build_snapshot(candidate, job)
    snap_hash = (row.snapshot or {}).get("resume_text_hash")
    live_hash = live.get("resume_text_hash")
    if snap_hash and live_hash and snap_hash != live_hash:
        row.status = "needs_candidate_review"
        row.execution = {
            **(row.execution or {}),
            "stale_resume": True,
            "snapshot_resume_hash": snap_hash,
            "live_resume_hash": live_hash,
        }
        session.flush()
        return {"ok": False, "detail": "stale_resume", "status": row.status}

    # Quota: earlier confirmations today may have used it up since this was queued.
    if not can_prepare_application(candidate):
        handoff(session, candidate=candidate, job=job, reasons=["quota_exhausted"], row=row)
        return {"ok": False, "detail": "quota_exhausted", "status": row.status}

    # Employer protection (design §8.4). In-platform applications go to our own employers.
    external = adapter.adapter_id != "hireasian_inplatform"
    if external and throttle.breaker_open(job):
        handoff(session, candidate=candidate, job=job, reasons=["employer_circuit_open"], row=row)
        return {"ok": False, "detail": "employer_circuit_open", "status": row.status}
    if external:
        wait = throttle.take_slot(job)
        if wait:
            created = row.created_at or _now()
            if created.tzinfo is None:
                created = created.replace(tzinfo=timezone.utc)
            if (_now() - created).total_seconds() > throttle.WAIT_LIMIT_SECONDS:
                handoff(session, candidate=candidate, job=job, reasons=["employer_cap_wait_expired"], row=row)
                return {"ok": False, "detail": "employer_cap_wait_expired", "status": row.status}
            row.status = "queued"
            row.execution = {
                **(row.execution or {}),
                "throttled_until": (_now() + timedelta(seconds=wait)).isoformat(),
            }
            session.flush()
            return {"ok": False, "detail": "employer_throttled", "status": row.status, "retry_in": wait}

    attempt_no = int((row.execution or {}).get("attempt_no") or 0) + 1
    idem = f"apply:{row.id}:{attempt_no}"
    existing_attempt = session.scalar(
        select(ApplicationAttempt).where(ApplicationAttempt.idempotency_key == idem)
    )
    if existing_attempt and existing_attempt.status == "succeeded":
        return {"ok": True, "status": row.status, "idempotent_replay": True}

    row.status = "submitting"
    row.execution = {
        **(row.execution or {}),
        "attempt_no": attempt_no,
        "submitting_at": _now().isoformat(),
        "consent_id_at_submit": str(consent.id),
        "consent_checked_at": _now().isoformat(),
    }
    attempt = ApplicationAttempt(
        id=uuid4(),
        application_id=row.id,
        attempt_no=attempt_no,
        adapter_id=adapter.adapter_id,
        status="started",
        idempotency_key=idem,
        request_meta={"keys": sorted(payload.keys())},
        response_meta={},
    )
    session.add(attempt)
    session.flush()

    result = adapter.submit(row, payload, session)
    attempt.finished_at = _now()
    attempt.response_meta = result.as_dict()
    attempt.error_class = result.error_class
    attempt.error_detail = result.detail
    if result.ok and result.evidence.get("provider_application_id"):
        attempt.provider_reference = str(result.evidence["provider_application_id"])
        attempt.status = "succeeded"
        row.provider_reference = attempt.provider_reference
        row.approved_at = row.approved_at or _now()
        if result.confirmation == "accepted":
            apply_status_transition(row, new_status="applied", confirmed=True)
            row.confirmed = True
            _spend_quota(candidate)
            row.submission_channel = adapter.adapter_id
        else:
            row.status = "submitted_unconfirmed"
            row.submission_channel = adapter.adapter_id
        enqueue_outbox(
            session,
            event_type="application.autonomous_submitted",
            payload={"application_id": str(row.id), "confirmation": result.confirmation},
            aggregate_type="application",
            aggregate_id=str(row.id),
        )
        session.flush()
        return {"ok": True, "status": row.status, "evidence": result.evidence}

    # Failure path
    attempt.status = "failed"
    err = result.error_class or "permanent"
    if external and err == "auth_missing":
        throttle.release_slot(job)  # nothing reached the employer
    if external and err == "rate_limited":
        # 429 from the employer's system: pause that employer and hand off (design §8.4).
        throttle.trip_breaker(job)
        row.execution = {**(row.execution or {}), "last_error": result.as_dict()}
        handoff(session, candidate=candidate, job=job, reasons=["employer_rate_limited"], row=row)
        return {"ok": False, "status": row.status, "error": result.as_dict()}
    if err == "ambiguous_timeout":
        # Never blind-retry. Reconcile only with authorised retrieve + evidence.
        if row.provider_reference:
            status = adapter.retrieve_submission_status(row.provider_reference, session)
            if status.get("found"):
                apply_status_transition(row, new_status="applied", confirmed=True)
                row.confirmed = True
                _spend_quota(candidate)
                attempt.status = "succeeded"
                return {"ok": True, "status": "applied", "recovered": True}
        row.status = "submission_unknown"
        row.execution = {
            **(row.execution or {}),
            "last_error": result.as_dict(),
            "retry_blocked": "uncertain_outcome",
        }
    elif err in ("retryable", "rate_limited"):
        row.status = "failed_retryable"
    elif err == "duplicate":
        row.status = "duplicate_prevented"
    elif err in ("needs_human", "auth_missing"):
        # CAPTCHA, login or an unknown question: park it in "Finish these" with the details ready.
        row.execution = {**(row.execution or {}), "last_error": result.as_dict()}
        reason = (result.detail or err) if err == "needs_human" else "adapter_submission_blocked"
        handoff(session, candidate=candidate, job=job, reasons=[reason], row=row)
        return {"ok": False, "status": row.status, "error": result.as_dict()}
    elif err == "blocked_by_provider":
        row.status = "blocked_by_provider"
    else:
        row.status = "failed_permanent"
    if err != "ambiguous_timeout":
        row.execution = {**(row.execution or {}), "last_error": result.as_dict()}
    session.flush()
    return {"ok": False, "status": row.status, "error": result.as_dict()}


def _spend_quota(candidate: Candidate) -> None:
    """Confirmed auto-submits are the only thing that counts toward the daily cap."""
    reset_application_window(candidate)
    candidate.applications_count_day += 1


def cancel_pending(session: Session, *, candidate: Candidate) -> int:
    rows = session.scalars(
        select(Application).where(
            Application.device_id == candidate.auth_sub,
            Application.application_mode == "autonomous",
            Application.status.in_(tuple(CANCELABLE_AUTONOMOUS)),
        )
    ).all()
    n = 0
    for row in rows:
        row.status = "cancelled"
        n += 1
    session.flush()
    return n


def cancel_one(
    session: Session, *, candidate: Candidate, application_id: UUID
) -> dict[str, Any]:
    row = session.get(Application, application_id)
    if row is None or row.device_id != candidate.auth_sub:
        return {"ok": False, "detail": "not_found"}
    if row.status in NON_CANCELABLE_AFTER_SUBMIT:
        return {
            "ok": False,
            "detail": "already_submitted_or_unknown",
            "status": row.status,
            "note": "Cannot undo an application already sent or with uncertain provider outcome",
        }
    if row.status not in CANCELABLE_AUTONOMOUS:
        return {"ok": False, "detail": "not_cancelable", "status": row.status}
    row.status = "cancelled"
    session.flush()
    return {"ok": True, "status": "cancelled", "application_id": str(row.id)}


def pause_all(session: Session, *, candidate: Candidate) -> None:
    candidate.autonomous_apply_paused = True
    cancel_pending(session, candidate=candidate)
