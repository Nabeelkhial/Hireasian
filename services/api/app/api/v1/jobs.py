from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.job import Job

router = APIRouter(tags=["jobs"])


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    company_name: str
    location: str | None
    apply_url: str
    source: str
    fit_score: int | None = None


class JobsListResponse(BaseModel):
    data: list[JobOut]
    meta: dict[str, Any]


@router.get("/jobs", response_model=JobsListResponse)
def list_jobs(session: Session = Depends(get_session)) -> JobsListResponse:
    rows = session.scalars(select(Job).where(Job.is_active.is_(True)).order_by(Job.fetched_at.desc())).all()
    data = [
        JobOut(
            id=row.id,
            title=row.title,
            company_name=row.company_name,
            location=row.location,
            apply_url=row.apply_url,
            source=row.source,
            fit_score=None,
        )
        for row in rows
    ]
    return JobsListResponse(data=data, meta={"count": len(data)})
