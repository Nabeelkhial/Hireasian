"""Marketplace funnel, inventory, and activation APIs."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth import get_current_candidate, get_current_employer_user
from app.db import get_session
from app.models.candidate import Candidate
from app.models.employer import EmployerUser
from app.modules.employer.permissions import require_permission
from app.modules.marketplace.activation import candidate_activation, employer_activation
from app.modules.marketplace.events import emit_marketplace_event
from app.modules.marketplace.funnel import candidate_funnel, employer_funnel, live_inventory
from app.modules.marketplace.taxonomy import ALL_EVENTS, EVENT_VERSION
from app.modules.marketplace.weekly_report import build_weekly_report
from app.modules.ops_auth import require_ops_auth

router = APIRouter(prefix="/marketplace", tags=["marketplace"])


@router.get("/taxonomy")
def marketplace_taxonomy() -> dict[str, Any]:
    return {
        "event_version": EVENT_VERSION,
        "events": sorted(ALL_EVENTS),
        "rules": [
            "job_viewed is not an application",
            "shortlist is not an interview",
            "offer is not a hire",
            "no email/name/resume in event properties",
        ],
    }


@router.get("/inventory", dependencies=[Depends(require_ops_auth)])
def marketplace_inventory(session: Session = Depends(get_session)) -> dict[str, Any]:
    return {"data": live_inventory(session)}


@router.get("/funnels/candidate", dependencies=[Depends(require_ops_auth)])
def funnel_candidate(
    days: int = Query(default=30, ge=1, le=365),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    return {"data": candidate_funnel(session, days=days)}


@router.get("/funnels/employer", dependencies=[Depends(require_ops_auth)])
def funnel_employer(
    days: int = Query(default=30, ge=1, le=365),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    return {"data": employer_funnel(session, days=days)}


@router.get("/reports/weekly", dependencies=[Depends(require_ops_auth)])
def weekly_marketplace_report(
    days: int = Query(default=7, ge=1, le=90),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Pilot weekly report — real table/event counts only; zeros when no activity."""
    return {"data": build_weekly_report(session, days=days)}


@router.get("/me/activation")
def my_activation(
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    data = candidate_activation(candidate)
    # Emit completion events once when thresholds met (idempotent)
    if data["onboarding_completed"]:
        emit_marketplace_event(
            session,
            event_name="onboarding_completed",
            actor_type="candidate",
            actor_id=candidate.id,
            candidate_id=candidate.id,
            idempotency_key=f"onboarding_completed:{candidate.id}",
        )
    if data["profile_completed"]:
        emit_marketplace_event(
            session,
            event_name="profile_completed",
            actor_type="candidate",
            actor_id=candidate.id,
            candidate_id=candidate.id,
            idempotency_key=f"profile_completed:{candidate.id}",
        )
    session.commit()
    return {"data": data}


@router.get("/orgs/{org_id}/activation")
def org_activation(
    org_id: UUID,
    user: EmployerUser = Depends(get_current_employer_user),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    require_permission(session, organization_id=org_id, user=user, permission="org.read")
    return {"data": employer_activation(session, organization_id=org_id)}
