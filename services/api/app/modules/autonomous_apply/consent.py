"""Consent manager for autonomous apply."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.autonomous_apply import AutonomousApplyConsent
from app.models.candidate import Candidate

CONSENT_VERSION = "2026-12-02.v1"
TERMS_VERSION = "autonomous-apply-2026-12-02"


def active_consent(session: Session, candidate_id: UUID) -> AutonomousApplyConsent | None:
    rows = session.scalars(
        select(AutonomousApplyConsent)
        .where(AutonomousApplyConsent.candidate_id == candidate_id)
        .order_by(AutonomousApplyConsent.granted_at.desc())
    ).all()
    for row in rows:
        if row.revoked_at is None:
            return row
    return None


def grant_consent(
    session: Session,
    *,
    candidate: Candidate,
    channels: list[str],
    resume_and_profile_usage: bool,
    permitted_job_categories: list[str],
    permitted_locations: list[str],
    salary_preferences: dict[str, Any],
    work_authorization_instructions: str,
    daily_limit: int,
    monthly_limit: int,
    answer_generation_authorized: bool,
    browser_automation_authorized: bool,
    terms_version: str = TERMS_VERSION,
) -> AutonomousApplyConsent:
    # Revoke any prior active consents (version bump / re-grant).
    prior = active_consent(session, candidate.id)
    now = datetime.now(timezone.utc)
    if prior is not None:
        prior.revoked_at = now
        audit = list(prior.audit or [])
        audit.append({"event": "superseded", "at": now.isoformat()})
        prior.audit = audit

    if not work_authorization_instructions.strip():
        raise ValueError("work_authorization_instructions required — never inferred")
    if not channels:
        raise ValueError("at least one authorized channel required")
    if daily_limit < 1 or monthly_limit < 1:
        raise ValueError("limits must be positive")

    row = AutonomousApplyConsent(
        id=uuid4(),
        candidate_id=candidate.id,
        consent_version=CONSENT_VERSION,
        terms_version=terms_version,
        granted_at=now,
        revoked_at=None,
        channels=list(channels),
        resume_and_profile_usage=bool(resume_and_profile_usage),
        permitted_job_categories=list(permitted_job_categories),
        permitted_locations=list(permitted_locations),
        salary_preferences=dict(salary_preferences or {}),
        work_authorization_instructions=work_authorization_instructions.strip(),
        daily_limit=int(daily_limit),
        monthly_limit=int(monthly_limit),
        answer_generation_authorized=bool(answer_generation_authorized),
        browser_automation_authorized=bool(browser_automation_authorized),
        audit=[{"event": "granted", "at": now.isoformat(), "channels": list(channels)}],
    )
    session.add(row)
    session.flush()
    return row


def revoke_consent(session: Session, *, candidate: Candidate) -> AutonomousApplyConsent | None:
    row = active_consent(session, candidate.id)
    if row is None:
        return None
    now = datetime.now(timezone.utc)
    row.revoked_at = now
    audit = list(row.audit or [])
    audit.append({"event": "revoked", "at": now.isoformat()})
    row.audit = audit
    candidate.application_mode = "assisted"
    candidate.autonomous_apply_paused = True
    session.flush()
    return row


def consent_out(row: AutonomousApplyConsent | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return {
        "id": str(row.id),
        "consent_version": row.consent_version,
        "terms_version": row.terms_version,
        "granted_at": row.granted_at.isoformat() if row.granted_at else None,
        "revoked_at": row.revoked_at.isoformat() if row.revoked_at else None,
        "active": row.revoked_at is None,
        "channels": row.channels or [],
        "resume_and_profile_usage": row.resume_and_profile_usage,
        "permitted_job_categories": row.permitted_job_categories or [],
        "permitted_locations": row.permitted_locations or [],
        "salary_preferences": row.salary_preferences or {},
        "work_authorization_instructions": row.work_authorization_instructions,
        "daily_limit": row.daily_limit,
        "monthly_limit": row.monthly_limit,
        "answer_generation_authorized": row.answer_generation_authorized,
        "browser_automation_authorized": row.browser_automation_authorized,
    }
