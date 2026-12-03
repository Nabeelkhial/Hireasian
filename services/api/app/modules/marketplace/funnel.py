"""Funnel analytics with explicit numerator / denominator / period definitions."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import distinct, func, select
from sqlalchemy.orm import Session

from app.models.marketplace import MarketplaceEvent
from app.models.ats import AtsApplication
from app.models.candidate import Candidate
from app.models.employer import Organization
from app.models.job import Job


def _period(days: int) -> tuple[datetime, datetime, str]:
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    return start, end, f"last_{days}_days"


def _count_events(
    session: Session,
    event_name: str,
    start: datetime,
    end: datetime,
    *,
    organization_id: UUID | None = None,
) -> int:
    stmt = select(func.count()).where(
        MarketplaceEvent.event_name == event_name,
        MarketplaceEvent.occurred_at >= start,
        MarketplaceEvent.occurred_at < end,
    )
    if organization_id is not None:
        stmt = stmt.where(MarketplaceEvent.organization_id == organization_id)
    return int(session.scalar(stmt) or 0)


def _rate(num: int, den: int) -> float | None:
    if den <= 0:
        return None
    return round(num / den, 4)


def candidate_funnel(session: Session, *, days: int = 30) -> dict[str, Any]:
    start, end, period = _period(days)
    registered = _count_events(session, "candidate_registered", start, end)
    onboarded = _count_events(session, "onboarding_completed", start, end)
    profiled = _count_events(session, "profile_completed", start, end)
    viewed = _count_events(session, "job_viewed", start, end)
    started = _count_events(session, "application_started", start, end)
    submitted = _count_events(session, "application_submitted", start, end)

    stages = [
        {
            "stage": "registration",
            "event": "candidate_registered",
            "count": registered,
            "numerator": registered,
            "denominator": None,
            "conversion_from_prior": None,
        },
        {
            "stage": "onboarding",
            "event": "onboarding_completed",
            "count": onboarded,
            "numerator": onboarded,
            "denominator": registered,
            "conversion_from_prior": _rate(onboarded, registered),
        },
        {
            "stage": "profile_completion",
            "event": "profile_completed",
            "count": profiled,
            "numerator": profiled,
            "denominator": onboarded if onboarded else registered,
            "conversion_from_prior": _rate(profiled, onboarded if onboarded else registered),
        },
        {
            "stage": "job_discovery_detail",
            "event": "job_viewed",
            "count": viewed,
            "numerator": viewed,
            "denominator": registered,
            "conversion_from_prior": _rate(viewed, registered),
            "note": "job_viewed is not an application",
        },
        {
            "stage": "application_started",
            "event": "application_started",
            "count": started,
            "numerator": started,
            "denominator": viewed if viewed else registered,
            "conversion_from_prior": _rate(started, viewed if viewed else registered),
        },
        {
            "stage": "application_submitted",
            "event": "application_submitted",
            "count": submitted,
            "numerator": submitted,
            "denominator": started if started else registered,
            "conversion_from_prior": _rate(submitted, started if started else registered),
        },
    ]
    return {
        "funnel": "candidate",
        "reporting_period": period,
        "period_start": start.isoformat(),
        "period_end": end.isoformat(),
        "event_version": "marketplace-1.0",
        "stages": stages,
    }


def employer_funnel(session: Session, *, days: int = 30) -> dict[str, Any]:
    start, end, period = _period(days)
    registered = _count_events(session, "employer_registered", start, end)
    org_created = _count_events(session, "organization_created", start, end)
    verified = _count_events(session, "organization_verified", start, end)
    published = _count_events(session, "job_published", start, end)
    applicant = _count_events(session, "applicant_received", start, end)
    shortlisted = _count_events(session, "candidate_shortlisted", start, end)
    interviewed = _count_events(session, "interview_scheduled", start, end)
    hired = _count_events(session, "candidate_hired", start, end)

    def stage(name: str, event: str, count: int, den: int | None, note: str | None = None) -> dict[str, Any]:
        return {
            "stage": name,
            "event": event,
            "count": count,
            "numerator": count,
            "denominator": den,
            "conversion_from_prior": _rate(count, den) if den is not None else None,
            "note": note,
        }

    return {
        "funnel": "employer",
        "reporting_period": period,
        "period_start": start.isoformat(),
        "period_end": end.isoformat(),
        "event_version": "marketplace-1.0",
        "stages": [
            stage("registration", "employer_registered", registered, None),
            stage("organization_creation", "organization_created", org_created, registered),
            stage(
                "verification",
                "organization_verified",
                verified,
                org_created if org_created else registered,
                "Domain alone never verifies",
            ),
            stage("first_job_published", "job_published", published, verified if verified else org_created),
            stage("first_applicant", "applicant_received", applicant, published),
            stage(
                "first_shortlist",
                "candidate_shortlisted",
                shortlisted,
                applicant,
                "Shortlist is not an interview",
            ),
            stage(
                "first_interview",
                "interview_scheduled",
                interviewed,
                shortlisted if shortlisted else applicant,
                "Interview ≠ offer",
            ),
            stage(
                "first_hire",
                "candidate_hired",
                hired,
                interviewed if interviewed else applicant,
                "Offer is not counted as hire",
            ),
        ],
    }


def live_inventory(session: Session) -> dict[str, Any]:
    """Point-in-time inventory — not a conversion claim."""
    return {
        "as_of": datetime.now(timezone.utc).isoformat(),
        "candidates_registered": int(session.scalar(select(func.count()).select_from(Candidate)) or 0),
        "candidates_active": int(
            session.scalar(select(func.count()).where(Candidate.deleted_at.is_(None))) or 0
        ),
        "candidates_discoverable": int(
            session.scalar(
                select(func.count()).where(
                    Candidate.discoverable_to_employers.is_(True),
                    Candidate.deleted_at.is_(None),
                )
            )
            or 0
        ),
        "candidates_resume_ready": int(
            session.scalar(
                select(func.count()).where(
                    Candidate.resume_status == "ready",
                    Candidate.deleted_at.is_(None),
                )
            )
            or 0
        ),
        "jobs_sourced_active": int(
            session.scalar(
                select(func.count()).where(Job.ownership == "sourced", Job.is_active.is_(True))
            )
            or 0
        ),
        "jobs_employer_published": int(
            session.scalar(
                select(func.count()).where(
                    Job.ownership == "employer",
                    Job.posting_status == "published",
                    Job.is_active.is_(True),
                )
            )
            or 0
        ),
        "orgs_verified": int(
            session.scalar(
                select(func.count()).where(Organization.verification_status == "verified")
            )
            or 0
        ),
        "ats_applications": int(session.scalar(select(func.count()).select_from(AtsApplication)) or 0),
        "ats_interviews": int(
            session.scalar(select(func.count()).where(AtsApplication.stage == "interview")) or 0
        ),
        "ats_hires": int(
            session.scalar(select(func.count()).where(AtsApplication.stage == "hired")) or 0
        ),
        "orgs_with_applicants": int(
            session.scalar(select(func.count(distinct(AtsApplication.organization_id)))) or 0
        ),
        "note": "Inventory counts are live table scans — not fabricated traction",
    }
