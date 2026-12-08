from __future__ import annotations

from datetime import datetime

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy import case, select
from sqlalchemy.orm import Session

from app.auth import get_optional_candidate, owner_key_from_headers
from app.db import get_session
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.swipe import Swipe
from app.modules.matching.score import score_for_candidate

router = APIRouter(tags=["saved"])

SAVED_DECISIONS = ("interested", "priority")


class SavedJobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    company_name: str
    location: str | None
    apply_url: str
    source: str
    fit_score: int | None = None
    decision: str
    department: str | None = None
    published_at: datetime | None = None


class SavedListResponse(BaseModel):
    data: list[SavedJobOut]
    meta: dict[str, Any]


@router.get("/saved", response_model=SavedListResponse)
def list_saved(
    session: Session = Depends(get_session),
    device_id: str = Depends(owner_key_from_headers),
    candidate: Candidate | None = Depends(get_optional_candidate),
) -> SavedListResponse:
    decision_rank = case(
        (Swipe.decision == "priority", 0),
        else_=1,
    )
    rows = session.execute(
        select(Job, Swipe.decision, Swipe.updated_at)
        .join(Swipe, Swipe.job_id == Job.id)
        .where(
            Swipe.device_id == device_id,
            Swipe.decision.in_(SAVED_DECISIONS),
        )
        .order_by(decision_rank.asc(), Swipe.updated_at.desc())
    ).all()

    data = []
    for job, decision, _updated_at in rows:
        fit_score: int | None = None
        if candidate is not None:
            scored = score_for_candidate(
                job,
                profile=candidate.profile,
                facts=candidate.resume_facts,
                resume_document=candidate.resume_document,
            )
            fit_score = scored.fit_score if not (
                scored.fit_score == 0 and all(f.pct == 0 for f in scored.factors)
            ) else None
        data.append(
            SavedJobOut(
                id=job.id,
                title=job.title,
                company_name=job.company_name,
                location=job.location,
                apply_url=job.apply_url,
                source=job.source,
                fit_score=fit_score,
                decision=decision,
                department=job.department,
                published_at=job.published_at,
            )
        )
    return SavedListResponse(data=data, meta={"count": len(data)})