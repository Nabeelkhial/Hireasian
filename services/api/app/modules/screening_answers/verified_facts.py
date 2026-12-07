"""Build autofill verified_facts — never invent RTW, salary, or years."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.autonomous_apply import AutonomousApplyConsent
from app.models.candidate import Candidate
from app.models.job_resume_version import JobResumeVersion


def _blank_to_none(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _confirmed_fact(facts: list[Any], kind: str) -> str | None:
    for raw in facts or []:
        if not isinstance(raw, dict):
            continue
        if raw.get("kind") != kind:
            continue
        if not raw.get("confirmed"):
            continue
        return _blank_to_none(raw.get("value"))
    return None


def _profile_str(profile: dict[str, Any], *keys: str) -> str | None:
    for key in keys:
        if key in profile and profile[key] is not None:
            return _blank_to_none(profile[key])
    return None


def build_verified_facts(
    candidate: Candidate,
    *,
    session: Session | None = None,
) -> dict[str, Any]:
    """Explicit user-provided facts only. Missing keys are null (never inferred)."""
    profile = dict(candidate.profile or {})
    facts = list(candidate.resume_facts or [])

    first = _blank_to_none(candidate.first)
    last = _blank_to_none(candidate.last)
    full_name = None
    if first or last:
        full_name = " ".join(p for p in (first, last) if p).strip() or None

    work_authorization = _profile_str(
        profile, "work_authorization", "workAuthorization", "right_to_work"
    )
    visa_sponsorship_needed = None
    raw_visa = profile.get("visa_sponsorship_needed")
    if raw_visa is None:
        raw_visa = profile.get("visaSponsorshipNeeded")
    if isinstance(raw_visa, bool):
        visa_sponsorship_needed = raw_visa
    elif isinstance(raw_visa, str) and raw_visa.strip():
        lowered = raw_visa.strip().lower()
        if lowered in ("true", "yes", "1"):
            visa_sponsorship_needed = True
        elif lowered in ("false", "no", "0"):
            visa_sponsorship_needed = False

    if session is not None and work_authorization is None:
        consent = session.scalars(
            select(AutonomousApplyConsent).where(
                AutonomousApplyConsent.candidate_id == candidate.id
            )
        ).first()
        if consent is not None:
            work_authorization = _blank_to_none(consent.work_authorization_instructions)

    years = _profile_str(profile, "years_experience", "yearsExperience")
    if years is None:
        years = _confirmed_fact(facts, "years_experience")

    return {
        "full_name": full_name,
        "first_name": first,
        "last_name": last,
        "email": _blank_to_none(candidate.email),
        "phone": _blank_to_none(candidate.phone),
        "location_city": _profile_str(profile, "location_city", "city", "locationCity"),
        "location_country": _blank_to_none(candidate.country)
        or _profile_str(profile, "location_country", "country"),
        "linkedin_url": _profile_str(profile, "linkedin_url", "linkedinUrl", "linkedin"),
        "portfolio_url": _profile_str(profile, "portfolio_url", "portfolioUrl", "portfolio"),
        "github_url": _profile_str(profile, "github_url", "githubUrl", "github"),
        "current_title": _profile_str(profile, "current_title", "currentTitle", "title")
        or _confirmed_fact(facts, "title"),
        "years_experience": years,
        "work_authorization": work_authorization,
        "visa_sponsorship_needed": visa_sponsorship_needed,
        "notice_period": _profile_str(profile, "notice_period", "noticePeriod", "notice"),
        "salary_expectation": _profile_str(
            profile, "salary_expectation", "salaryExpectation", "expected_salary"
        ),
    }


def tailored_resume_meta(
    session: Session,
    *,
    candidate_id: UUID,
    job_id: UUID,
) -> dict[str, Any] | None:
    row = session.scalars(
        select(JobResumeVersion)
        .where(
            JobResumeVersion.candidate_id == candidate_id,
            JobResumeVersion.job_id == job_id,
            JobResumeVersion.status.in_(("approved", "draft")),
        )
        .order_by(
            # Prefer approved
            JobResumeVersion.status.desc(),
            JobResumeVersion.updated_at.desc(),
        )
    ).first()
    if row is None:
        return None
    summary = ""
    doc = row.document or {}
    if isinstance(doc, dict):
        summary = str(doc.get("summary") or doc.get("professional_summary") or "").strip()
    if not summary and row.markdown:
        summary = (row.markdown or "")[:280].strip()
    return {
        "id": str(row.id),
        "status": row.status,
        "label": row.label,
        "summary_snippet": summary[:400] if summary else None,
        "preview_path": f"/api/v1/intelligence/jobs/{job_id}/resume-versions/{row.id}",
        "download_path": f"/api/v1/intelligence/jobs/{job_id}/resume-versions/{row.id}/download",
    }
