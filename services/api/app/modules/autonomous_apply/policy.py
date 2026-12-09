"""Application policy engine — eligibility with explicit reason codes."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.autonomous_apply import AutonomousApplyConsent
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.autonomous_apply.adapters import assisted_fallback_reason, select_adapter
from app.modules.applications.status import AUTONOMOUS_TERMINAL
from app.modules.billing.plans import has_active_plan
from app.modules.profile.resume_ready import candidate_has_ready_resume

JOB_FRESHNESS_HOURS = 48


def _fresh(job: Job) -> bool:
    fetched = job.fetched_at
    if fetched is None:
        return False
    if fetched.tzinfo is None:
        fetched = fetched.replace(tzinfo=timezone.utc)
    return fetched >= datetime.now(timezone.utc) - timedelta(hours=JOB_FRESHNESS_HOURS)


def _prefs_match(candidate: Candidate, consent: AutonomousApplyConsent, job: Job) -> list[str]:
    reasons: list[str] = []
    locs = [str(x).lower() for x in (consent.permitted_locations or [])]
    if locs and locs != ["*"]:
        job_loc = (job.location or "").lower()
        country = (candidate.country or "").lower()
        if job_loc and not any(tok in job_loc for tok in locs) and not any(tok in country for tok in locs):
            # Soft: also allow remote keywords
            if "remote" not in job_loc and "remote" not in locs:
                reasons.append("location_not_permitted")
    cats = [str(x).lower() for x in (consent.permitted_job_categories or [])]
    if cats and cats != ["*"]:
        blob = f"{job.title or ''} {job.company_name or ''}".lower()
        if not any(c in blob for c in cats):
            reasons.append("category_not_permitted")
    salary = consent.salary_preferences or {}
    min_sal = salary.get("min")
    if min_sal is not None:
        job_min = getattr(job, "salary_min", None)
        job_max = getattr(job, "salary_max", None)
        # Missing salary must NEVER count as satisfying a salary floor.
        if job_min is None and job_max is None:
            reasons.append("salary_unknown_cannot_satisfy_floor")
        else:
            try:
                comparable = float(job_min) if job_min is not None else float(job_max)
                if comparable < float(min_sal):
                    reasons.append("salary_below_preference")
            except (TypeError, ValueError):
                reasons.append("salary_unknown_cannot_satisfy_floor")
    return reasons


def _work_countries(candidate: Candidate) -> set[str]:
    """ISO-2 codes the candidate said they can work from (never inferred from free text)."""
    profile = candidate.profile or {}
    codes = [profile.get("country_code"), *(profile.get("preferred_countries") or [])]
    if len(str(candidate.country or "").strip()) == 2:
        codes.append(candidate.country)
    return {str(c).strip().upper() for c in codes if c and len(str(c).strip()) == 2}


def _country_reason(candidate: Candidate, job: Job) -> str | None:
    """Country-limited roles (e.g. remote, US only) need the candidate's country on the list."""
    elig = {str(c).upper() for c in (job.eligible_countries or []) if c} if isinstance(job.eligible_countries, list) else set()
    if not elig:
        return None
    mine = _work_countries(candidate)
    if not mine:
        return "work_country_unverified"
    return None if mine & elig else "country_not_eligible"


def evaluate(
    session: Session,
    *,
    candidate: Candidate,
    job: Job,
    consent: AutonomousApplyConsent | None,
) -> dict[str, Any]:
    reasons: list[str] = []

    if candidate.application_mode != "autonomous":
        reasons.append("application_mode_assisted")
    if candidate.autonomous_apply_paused:
        reasons.append("autonomous_paused")
    if consent is None or consent.revoked_at is not None:
        reasons.append("consent_missing_or_revoked")
    if not job.is_active:
        reasons.append("job_inactive")
    if not _fresh(job):
        reasons.append("job_stale")
    if not candidate_has_ready_resume(candidate):
        reasons.append("resume_not_ready")
    if not has_active_plan(candidate):
        reasons.append("plan_inactive")
    country = _country_reason(candidate, job)
    if country:
        reasons.append(country)

    existing = session.scalar(
        select(Application).where(
            Application.device_id == candidate.auth_sub,
            Application.job_id == job.id,
        )
    )
    if existing is not None:
        if existing.status in ("applied", "submitted_unconfirmed", "submitting"):
            reasons.append("duplicate_or_in_flight")
        elif existing.status in AUTONOMOUS_TERMINAL and existing.status != "cancelled":
            if existing.status == "duplicate_prevented":
                reasons.append("duplicate_prevented")
            elif existing.status not in ("cancelled", "revoked", "not_applied"):
                # Allow re-queue only for cancelled/revoked/not_applied
                if existing.status not in ("failed_retryable", "needs_candidate_review", "queued", "preparing", "ready"):
                    reasons.append("existing_application")

    if consent is not None:
        reasons.extend(_prefs_match(candidate, consent, job))
        # Daily autonomous count
        day_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if candidate.applications_day_key == day_key and candidate.applications_count_day >= consent.daily_limit:
            reasons.append("consent_daily_limit")
        # Monthly soft count via applications created this month in autonomous mode
        month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        month_count = session.scalar(
            select(func.count())
            .select_from(Application)
            .where(
                Application.device_id == candidate.auth_sub,
                Application.application_mode == "autonomous",
                Application.created_at >= month_start,
            )
        ) or 0
        if int(month_count) >= consent.monthly_limit:
            reasons.append("consent_monthly_limit")

        adapter = select_adapter(job, allowed_channels=list(consent.channels or []))
        if adapter is None:
            reasons.append("adapter_unsupported")
            adapter_id = None
        else:
            # Partner adapters without live submission still "support" for routing but fail auth —
            # treat non-submitting capabilities as unsupported for auto-submit eligibility.
            cap = adapter.capability()
            if not cap.submission and adapter.adapter_id != "hireasian_inplatform":
                reasons.append("adapter_submission_blocked")
            adapter_id = adapter.adapter_id
    else:
        adapter_id = None

    # Profile completeness
    if not (candidate.first and candidate.last and candidate.email):
        reasons.append("profile_incomplete")
    if consent is not None and not (consent.work_authorization_instructions or "").strip():
        reasons.append("work_authorization_missing")

    eligible = not reasons
    return {
        "eligible": eligible,
        "reasons": reasons,
        "adapter_id": adapter_id if eligible else adapter_id,
        "fallback": None if eligible else assisted_fallback_reason(job),
    }
