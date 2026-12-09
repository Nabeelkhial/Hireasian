from __future__ import annotations

import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_candidate, reset_application_window
from app.db import get_session
from app.models.candidate import Candidate
from app.modules.billing.plans import (
    LOCALIZED_PRICES,
    PLAN_CAPS,
    PLAN_DIAMOND,
    PLAN_MONTHLY,
    PLAN_QUARTERLY,
    PLAN_YEARLY,
    daily_cap_for,
    has_active_plan,
)
from app.modules.profile.resume_ready import candidate_has_ready_resume
from app.platform.outbox import enqueue_outbox

router = APIRouter(tags=["entitlements"])


def qa_entitlements_allowed() -> bool:
    """QA plan activation is lab-only. Production must use store/server receipts."""
    explicit = os.getenv("HIREASIAN_ALLOW_QA_ENTITLEMENTS", "").strip().lower()
    if explicit in {"1", "true", "yes", "on"}:
        return True
    if explicit in {"0", "false", "no", "off"}:
        return False
    env = os.getenv("HIREASIAN_ENV", os.getenv("ENV", "development")).strip().lower()
    return env not in {"production", "prod"}


class EntitlementOut(BaseModel):
    plan: str
    plus_active: bool
    plus_trial: bool
    applications_count_day: int
    applications_daily_cap: int
    can_prepare: bool
    can_mock_interview: bool
    resume_ready: bool
    localized_price: str
    plans: dict[str, dict[str, str | int]]
    # Legacy aliases
    tailor_count_month: int
    tailor_limit: int
    can_tailor: bool
    free_tailor_limit: int
    billing_source: str = Field(description="qa | none — store receipts not wired in lab")


class EntitlementResponse(BaseModel):
    data: EntitlementOut


class ActivatePlanIn(BaseModel):
    plan: str = Field(description="monthly | quarterly | yearly | diamond")


def _out(candidate: Candidate) -> EntitlementOut:
    reset_application_window(candidate)
    active = has_active_plan(candidate)
    cap = daily_cap_for(candidate.plan) if active else 0
    used = candidate.applications_count_day
    ready = candidate_has_ready_resume(candidate)
    can = active and used < cap and ready
    price = LOCALIZED_PRICES.get(candidate.plan, "Price from App Store")
    return EntitlementOut(
        plan=candidate.plan or "",
        plus_active=active,
        plus_trial=False,
        applications_count_day=used,
        applications_daily_cap=cap,
        can_prepare=can,
        can_mock_interview=can,
        resume_ready=ready,
        localized_price=price,
        plans={
            PLAN_MONTHLY: {"cap": PLAN_CAPS[PLAN_MONTHLY], "price": LOCALIZED_PRICES[PLAN_MONTHLY]},
            PLAN_QUARTERLY: {"cap": PLAN_CAPS[PLAN_QUARTERLY], "price": LOCALIZED_PRICES[PLAN_QUARTERLY]},
            PLAN_YEARLY: {"cap": PLAN_CAPS[PLAN_YEARLY], "price": LOCALIZED_PRICES[PLAN_YEARLY]},
            PLAN_DIAMOND: {"cap": PLAN_CAPS[PLAN_DIAMOND], "price": LOCALIZED_PRICES[PLAN_DIAMOND]},
        },
        tailor_count_month=used,
        tailor_limit=cap,
        can_tailor=can,
        free_tailor_limit=0,
        billing_source="qa" if active else "none",
    )


@router.get("/entitlements", response_model=EntitlementResponse)
def get_entitlements(candidate: Candidate = Depends(get_current_candidate)) -> EntitlementResponse:
    return EntitlementResponse(data=_out(candidate))


@router.post("/entitlements/plan", response_model=EntitlementResponse)
def activate_plan_qa(
    body: ActivatePlanIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> EntitlementResponse:
    """QA/dev entitlement until RevenueCat / store server notifications are wired.

    Disabled when ``HIREASIAN_ENV=production`` unless
    ``HIREASIAN_ALLOW_QA_ENTITLEMENTS=1`` is explicitly set (emergency lab only).
    """
    if not qa_entitlements_allowed():
        raise HTTPException(
            status_code=403,
            detail={
                "code": "store_billing_required",
                "message": (
                    "In-app purchases are not activated via this API in production. "
                    "Use App Store / Play Billing, or browse jobs without applying."
                ),
            },
        )
    plan = body.plan.strip().lower()
    if plan not in PLAN_CAPS:
        raise HTTPException(status_code=422, detail="Invalid plan")
    candidate.plan = plan
    candidate.plus_active = True
    candidate.plus_trial = False
    enqueue_outbox(
        session,
        event_type="billing.entitlement_changed",
        aggregate_type="candidate",
        aggregate_id=str(candidate.id),
        payload={"candidate_id": str(candidate.id), "plan": plan, "source": "qa_entitlement"},
    )
    session.commit()
    session.refresh(candidate)
    return EntitlementResponse(data=_out(candidate))


@router.post("/entitlements/plus", response_model=EntitlementResponse)
def activate_plus_qa(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> EntitlementResponse:
    """Back-compat: maps old Plus toggle to Yearly."""
    return activate_plan_qa(
        ActivatePlanIn(plan=PLAN_YEARLY),
        session=session,
        candidate=candidate,
    )
