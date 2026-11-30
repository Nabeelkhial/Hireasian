from __future__ import annotations

from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.job import Job
from app.models.swipe import Swipe

router = APIRouter(tags=["swipes"])

ALLOWED = {"pass", "interested", "priority"}


class SwipeIn(BaseModel):
    job_id: UUID
    decision: str = Field(min_length=1)


class SwipeOut(BaseModel):
    job_id: UUID
    decision: str


@router.post("/swipes", response_model=SwipeOut)
def record_swipe(
    body: SwipeIn,
    session: Session = Depends(get_session),
    x_device_id: str | None = Header(default=None, alias="X-Device-Id"),
) -> SwipeOut:
    if body.decision not in ALLOWED:
        raise HTTPException(status_code=422, detail="Invalid decision")

    device_id = (x_device_id or "anonymous").strip() or "anonymous"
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

    session.commit()
    return SwipeOut(job_id=body.job_id, decision=body.decision)
