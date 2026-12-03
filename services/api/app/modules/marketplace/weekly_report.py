"""Weekly marketplace report from durable tables + marketplace_events.

Every metric includes numerator, denominator (where applicable), and period.
Never invents activity — empty events yield zeros.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import distinct, func, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.ats import AtsApplication
from app.models.candidate import Candidate
from app.models.employer import Organization
from app.models.job import Job
from app.models.marketplace import MarketplaceEvent
from app.models.swipe import Swipe


def _period(days: int = 7) -> tuple[datetime, datetime, str]:
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    return start, end, f"last_{days}_days"


def _event_count(
    session: Session,
    name: str,
    start: datetime,
    end: datetime,
) -> int:
    return int(
        session.scalar(
            select(func.count()).where(
                MarketplaceEvent.event_name == name,
                MarketplaceEvent.occurred_at >= start,
                MarketplaceEvent.occurred_at < end,
            )
        )
        or 0
    )


def _metric(
    *,
    name: str,
    numerator: int,
    denominator: int | None,
    definition: str,
    period: str,
    source: str,
) -> dict[str, Any]:
    rate = round(numerator / denominator, 4) if denominator and denominator > 0 else None
    return {
        "name": name,
        "numerator": numerator,
        "denominator": denominator,
        "rate": rate,
        "reporting_period": period,
        "definition": definition,
        "source": source,
    }


def _is_test_email(email: str | None) -> bool:
    e = (email or "").lower()
    return any(
        x in e
        for x in (
            "@example.",
            "@test.",
            "persona",
            "phase8_",
            "+test@",
        )
    )


def build_weekly_report(session: Session, *, days: int = 7) -> dict[str, Any]:
    start, end, period = _period(days)

    # --- inventory (point-in-time) ---
    orgs_verified = int(
        session.scalar(select(func.count()).where(Organization.verification_status == "verified"))
        or 0
    )
    orgs_pending = int(
        session.scalar(select(func.count()).where(Organization.verification_status == "pending"))
        or 0
    )
    employer_published = int(
        session.scalar(
            select(func.count()).where(
                Job.ownership == "employer",
                Job.posting_status == "published",
                Job.is_active.is_(True),
            )
        )
        or 0
    )
    employer_pending_review = int(
        session.scalar(
            select(func.count()).where(
                Job.ownership == "employer",
                Job.posting_status == "pending_review",
            )
        )
        or 0
    )
    sourced_active = int(
        session.scalar(
            select(func.count()).where(Job.ownership == "sourced", Job.is_active.is_(True))
        )
        or 0
    )

    candidates = list(session.scalars(select(Candidate).where(Candidate.deleted_at.is_(None))).all())
    real_candidates = [c for c in candidates if not _is_test_email(c.email)]
    test_candidates = [c for c in candidates if _is_test_email(c.email)]
    resume_ready = sum(1 for c in candidates if c.resume_status == "ready")
    discoverable = sum(1 for c in candidates if c.discoverable_to_employers)

    # --- period activity from marketplace_events ---
    views = _event_count(session, "job_viewed", start, end)
    saved = _event_count(session, "job_saved", start, end)
    started = _event_count(session, "application_started", start, end)
    submitted = _event_count(session, "application_submitted", start, end)
    reviewed = _event_count(session, "applicant_reviewed", start, end)
    shortlists = _event_count(session, "candidate_shortlisted", start, end)
    interviews = _event_count(session, "interview_scheduled", start, end)
    offers = _event_count(session, "offer_created", start, end)
    hires = _event_count(session, "candidate_hired", start, end)
    registrations = _event_count(session, "candidate_registered", start, end)
    employer_regs = _event_count(session, "employer_registered", start, end)
    jobs_published = _event_count(session, "job_published", start, end)

    # Fallback swipe counts if marketplace events empty (legacy activity)
    swipe_saved = int(
        session.scalar(
            select(func.count()).where(Swipe.decision.in_(("interested", "priority")))
        )
        or 0
    )

    # Retention proxies: candidates with events on day0 and return in window
    # Without session store, approximate via distinct candidate_ids with ≥2 event days
    ret_7 = _return_rate(session, days=7)
    ret_30 = _return_rate(session, days=30)
    emp_ret_30 = _employer_return_rate(session, days=30)

    return {
        "generated_at": end.isoformat(),
        "reporting_period": period,
        "period_start": start.isoformat(),
        "period_end": end.isoformat(),
        "environment_note": (
            "Classify rows as test vs real using email/org markers. "
            "Compose DB today is predominantly test — do not report as production traction."
        ),
        "supply": {
            "verified_employers": _metric(
                name="verified_employers",
                numerator=orgs_verified,
                denominator=None,
                definition="Organizations with verification_status=verified",
                period="point_in_time",
                source="organizations",
            ),
            "pending_verification": _metric(
                name="pending_verification_orgs",
                numerator=orgs_pending,
                denominator=None,
                definition="Organizations with verification_status=pending",
                period="point_in_time",
                source="organizations",
            ),
            "active_employer_owned_jobs": _metric(
                name="active_employer_owned_jobs",
                numerator=employer_published,
                denominator=None,
                definition="ownership=employer AND posting_status=published AND is_active",
                period="point_in_time",
                source="jobs",
            ),
            "sourced_jobs_active": _metric(
                name="sourced_jobs_active",
                numerator=sourced_active,
                denominator=None,
                definition="ownership=sourced AND is_active — NOT employer-owned",
                period="point_in_time",
                source="jobs",
            ),
            "jobs_requiring_review": _metric(
                name="jobs_requiring_review",
                numerator=employer_pending_review,
                denominator=None,
                definition="employer jobs in pending_review (unverified publish path)",
                period="point_in_time",
                source="jobs",
            ),
            "jobs_published_events": _metric(
                name="jobs_published_events",
                numerator=jobs_published,
                denominator=None,
                definition="marketplace event job_published in period",
                period=period,
                source="marketplace_events",
            ),
        },
        "demand": {
            "registered_candidates_total": _metric(
                name="registered_candidates_total",
                numerator=len(candidates),
                denominator=None,
                definition="candidates with deleted_at IS NULL",
                period="point_in_time",
                source="candidates",
            ),
            "registered_candidates_test_heuristic": _metric(
                name="registered_candidates_test_heuristic",
                numerator=len(test_candidates),
                denominator=len(candidates) or None,
                definition="emails matching @example/@test/persona/phase8 heuristics",
                period="point_in_time",
                source="candidates",
            ),
            "registered_candidates_non_test_heuristic": _metric(
                name="registered_candidates_non_test_heuristic",
                numerator=len(real_candidates),
                denominator=len(candidates) or None,
                definition="active candidates NOT matching test email heuristics",
                period="point_in_time",
                source="candidates",
            ),
            "completed_profiles_resume_ready": _metric(
                name="completed_profiles_resume_ready",
                numerator=resume_ready,
                denominator=len(candidates) or None,
                definition="resume_status=ready among active candidates",
                period="point_in_time",
                source="candidates",
            ),
            "discoverable_profiles": _metric(
                name="discoverable_profiles",
                numerator=discoverable,
                denominator=len(candidates) or None,
                definition="discoverable_to_employers=true (opt-in only)",
                period="point_in_time",
                source="candidates",
            ),
            "candidate_registrations_period": _metric(
                name="candidate_registrations_period",
                numerator=registrations,
                denominator=None,
                definition="marketplace event candidate_registered",
                period=period,
                source="marketplace_events",
            ),
            "employer_registrations_period": _metric(
                name="employer_registrations_period",
                numerator=employer_regs,
                denominator=None,
                definition="marketplace event employer_registered",
                period=period,
                source="marketplace_events",
            ),
        },
        "activity": {
            "job_views": _metric(
                name="job_views",
                numerator=views,
                denominator=None,
                definition="job_viewed events — NOT applications",
                period=period,
                source="marketplace_events",
            ),
            "saved_jobs": _metric(
                name="saved_jobs",
                numerator=saved,
                denominator=None,
                definition="job_saved events (interested/priority swipe)",
                period=period,
                source="marketplace_events",
            ),
            "saved_jobs_legacy_swipes_point_in_time": _metric(
                name="saved_jobs_legacy_swipes",
                numerator=swipe_saved,
                denominator=None,
                definition="legacy swipes table interested+priority (all time) — use when events empty",
                period="point_in_time",
                source="swipes",
            ),
            "applications_started": _metric(
                name="applications_started",
                numerator=started,
                denominator=views if views else None,
                definition="application_started / job_viewed when views>0",
                period=period,
                source="marketplace_events",
            ),
            "applications_submitted": _metric(
                name="applications_submitted",
                numerator=submitted,
                denominator=started if started else None,
                definition="application_submitted / application_started when started>0",
                period=period,
                source="marketplace_events",
            ),
            "applications_reviewed": _metric(
                name="applications_reviewed",
                numerator=reviewed,
                denominator=submitted if submitted else None,
                definition="applicant_reviewed events (ATS under_review)",
                period=period,
                source="marketplace_events",
            ),
            "legacy_applications_rows": _metric(
                name="legacy_applications_rows",
                numerator=int(session.scalar(select(func.count()).select_from(Application)) or 0),
                denominator=None,
                definition="applications table row count (all statuses) — not funnel-confirmed",
                period="point_in_time",
                source="applications",
            ),
        },
        "outcomes": {
            "shortlists": _metric(
                name="shortlists",
                numerator=shortlists,
                denominator=submitted if submitted else None,
                definition="candidate_shortlisted — NOT interviews",
                period=period,
                source="marketplace_events",
            ),
            "interviews": _metric(
                name="interviews",
                numerator=interviews,
                denominator=shortlists if shortlists else None,
                definition="interview_scheduled ATS stage — NOT offers",
                period=period,
                source="marketplace_events",
            ),
            "offers": _metric(
                name="offers",
                numerator=offers,
                denominator=interviews if interviews else None,
                definition="offer_created — NOT hires",
                period=period,
                source="marketplace_events",
            ),
            "hires": _metric(
                name="hires",
                numerator=hires,
                denominator=offers if offers else None,
                definition="candidate_hired ATS stage only",
                period=period,
                source="marketplace_events",
            ),
            "ats_rows_point_in_time": _metric(
                name="ats_rows",
                numerator=int(session.scalar(select(func.count()).select_from(AtsApplication)) or 0),
                denominator=None,
                definition="ats_applications count",
                period="point_in_time",
                source="ats_applications",
            ),
        },
        "retention": {
            "candidate_return_7d": ret_7,
            "candidate_return_30d": ret_30,
            "employer_return_30d": emp_ret_30,
            "note": (
                "Return rates require marketplace_events with candidate_id/actor spanning days. "
                "UNKNOWN/null when insufficient event history."
            ),
        },
    }


def _day_key(ts: datetime | None) -> str | None:
    if ts is None:
        return None
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc).date().isoformat()


def _return_rate(session: Session, *, days: int) -> dict[str, Any]:
    """Candidates with an event on first day who also appear on a later day in window."""
    start, end, period = _period(days)
    # Portable across Postgres + SQLite (no date_trunc)
    rows = session.execute(
        select(
            MarketplaceEvent.candidate_id,
            MarketplaceEvent.occurred_at,
        ).where(
            MarketplaceEvent.candidate_id.is_not(None),
            MarketplaceEvent.occurred_at >= start,
            MarketplaceEvent.occurred_at < end,
        )
    ).all()
    by_cand: dict[str, set[Any]] = {}
    for cid, occurred in rows:
        if cid is None:
            continue
        day = _day_key(occurred)
        if day is None:
            continue
        by_cand.setdefault(str(cid), set()).add(day)
    cohort = sum(1 for days_set in by_cand.values() if len(days_set) >= 1)
    returned = sum(1 for days_set in by_cand.values() if len(days_set) >= 2)
    if cohort == 0:
        return {
            "name": f"candidate_return_{days}d",
            "numerator": None,
            "denominator": None,
            "rate": None,
            "reporting_period": period,
            "definition": "distinct event days ≥2 / candidates with ≥1 event day",
            "status": "UNKNOWN",
            "source": "marketplace_events",
        }
    return {
        "name": f"candidate_return_{days}d",
        "numerator": returned,
        "denominator": cohort,
        "rate": round(returned / cohort, 4),
        "reporting_period": period,
        "definition": "candidates with events on ≥2 distinct UTC days / candidates with ≥1 event day",
        "status": "MEASURED",
        "source": "marketplace_events",
    }


def _employer_return_rate(session: Session, *, days: int) -> dict[str, Any]:
    start, end, period = _period(days)
    rows = session.execute(
        select(
            MarketplaceEvent.organization_id,
            MarketplaceEvent.occurred_at,
        ).where(
            MarketplaceEvent.organization_id.is_not(None),
            MarketplaceEvent.occurred_at >= start,
            MarketplaceEvent.occurred_at < end,
        )
    ).all()
    by_org: dict[str, set[Any]] = {}
    for oid, occurred in rows:
        if oid is None:
            continue
        day = _day_key(occurred)
        if day is None:
            continue
        by_org.setdefault(str(oid), set()).add(day)
    cohort = len(by_org)
    returned = sum(1 for days_set in by_org.values() if len(days_set) >= 2)
    if cohort == 0:
        return {
            "name": f"employer_return_{days}d",
            "numerator": None,
            "denominator": None,
            "rate": None,
            "reporting_period": period,
            "definition": "orgs with events on ≥2 distinct UTC days / orgs with ≥1 event day",
            "status": "UNKNOWN",
            "source": "marketplace_events",
        }
    return {
        "name": f"employer_return_{days}d",
        "numerator": returned,
        "denominator": cohort,
        "rate": round(returned / cohort, 4),
        "reporting_period": period,
        "definition": "orgs with events on ≥2 distinct UTC days / orgs with ≥1 event day",
        "status": "MEASURED",
        "source": "marketplace_events",
    }
