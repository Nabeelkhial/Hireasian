from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import owner_key_from_headers
from app.db import get_session
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.swipe import Swipe
from app.modules.analytics import capture
from app.modules.marketplace.events import emit_marketplace_event

router = APIRouter(tags=["swipes"])

ALLOWED = {"pass", "interested", "priority"}


class SwipeIn(BaseModel):
    job_id: UUID
    decision: str = Field(min_length=1)


class SwipeOut(BaseModel):
    job_id: UUID
    decision: str
    autonomous_apply: dict[str, Any] | None = None


class UndoOut(BaseModel):
    job_id: UUID
    undone: bool
    cancelled_autonomous: int = 0


@router.post("/swipes", response_model=SwipeOut)
def record_swipe(
    body: SwipeIn,
    session: Session = Depends(get_session),
    device_id: str = Depends(owner_key_from_headers),
    authorization: str | None = Header(default=None),
) -> SwipeOut:
    if body.decision not in ALLOWED:
        raise HTTPException(status_code=422, detail="Invalid decision")
    job = session.get(Job, body.job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    existing = session.scalar(
        select(Swipe).where(Swipe.device_id == device_id, Swipe.job_id == body.job_id)
    )
    if existing is None:
        session.add(
            Swipe(
                id=uuid4(),
                device_id=device_id,
                job_id=body.job_id,
                decision=body.decision,
            )
        )
    else:
        existing.decision = body.decision

    emit_marketplace_event(
        session,
        event_name="job_swiped",
        actor_type="candidate",
        actor_id=device_id,
        job_id=body.job_id,
        idempotency_key=f"job_swiped:{device_id}:{body.job_id}:{body.decision}",
        properties={"decision": body.decision},
    )
    if body.decision in ("interested", "priority"):
        emit_marketplace_event(
            session,
            event_name="job_saved",
            actor_type="candidate",
            actor_id=device_id,
            job_id=body.job_id,
            idempotency_key=f"job_saved:{device_id}:{body.job_id}",
            properties={"decision": body.decision},
        )

    autonomous_apply: dict[str, Any] | None = None
    # Phase 22: autonomous enqueue requires Bearer JWT. Swipe alone is never consent.
    if body.decision in ("interested", "priority"):
        candidate = session.scalar(select(Candidate).where(Candidate.auth_sub == device_id))
        if candidate is not None and candidate.application_mode == "autonomous":
            from app.modules.autonomous_apply.orchestrator import enqueue_from_swipe

            has_bearer = bool(authorization and authorization.lower().startswith("bearer "))
            if not has_bearer:
                autonomous_apply = {
                    "enqueued": False,
                    "reason": "auth_required_for_autonomous",
                    "policy": {
                        "eligible": False,
                        "reasons": ["auth_required_for_autonomous"],
                        "fallback": "Sign in to use autonomous apply, or use assisted apply.",
                    },
                }
            else:
                autonomous_apply = enqueue_from_swipe(
                    session,
                    candidate=candidate,
                    job_id=body.job_id,
                    decision=body.decision,
                )

    session.commit()
    capture(
        "job_decision",
        properties={"job_id": str(body.job_id), "decision": body.decision, "input": "api"},
    )
    return SwipeOut(job_id=body.job_id, decision=body.decision, autonomous_apply=autonomous_apply)


@router.delete("/swipes/{job_id}", response_model=UndoOut)
def undo_swipe(
    job_id: UUID,
    session: Session = Depends(get_session),
    device_id: str = Depends(owner_key_from_headers),
) -> UndoOut:
    existing = session.scalar(
        select(Swipe).where(Swipe.device_id == device_id, Swipe.job_id == job_id)
    )
    if existing is None:
        return UndoOut(job_id=job_id, undone=False)
    session.delete(existing)

    cancelled = 0
    from app.models.application import Application
    from app.modules.applications.status import CANCELABLE_AUTONOMOUS

    pending = session.scalars(
        select(Application).where(
            Application.device_id == device_id,
            Application.job_id == job_id,
            Application.application_mode == "autonomous",
            Application.status.in_(tuple(CANCELABLE_AUTONOMOUS)),
        )
    ).all()
    for row in pending:
        row.status = "cancelled"
        cancelled += 1

    session.commit()
    capture("job_decision_undone", properties={"job_id": str(job_id)})
    return UndoOut(job_id=job_id, undone=True, cancelled_autonomous=cancelled)
