"""Candidate screening-answer cache + autofill context (assisted WebView)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.screening_answer import ANSWER_TYPES, CandidateScreeningAnswer
from app.modules.screening_answers.normalize import screening_question_hash
from app.modules.screening_answers.verified_facts import (
    build_verified_facts,
    tailored_resume_meta,
)

router = APIRouter(prefix="/candidate", tags=["candidate-autofill"])

AnswerType = Literal["text", "number", "boolean", "single_select", "multi_select"]


class ScreeningAnswerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    normalized_question_hash: str
    normalized_question_text: str
    raw_question_label: str
    answer_value: str
    answer_type: str
    source: str
    created_at: datetime
    updated_at: datetime


class ScreeningAnswerUpsertIn(BaseModel):
    raw_question_label: str = Field(min_length=1, max_length=2000)
    answer_value: str = Field(min_length=1, max_length=8000)
    answer_type: AnswerType = "text"


class ScreeningAnswerListResponse(BaseModel):
    data: list[ScreeningAnswerOut]


class ScreeningAnswerUpsertResponse(BaseModel):
    data: ScreeningAnswerOut


class AutofillContextOut(BaseModel):
    verified_facts: dict[str, Any]
    screening_answers: list[ScreeningAnswerOut]
    tailored_resume: dict[str, Any] | None = None


class AutofillContextResponse(BaseModel):
    data: AutofillContextOut


def _row_out(row: CandidateScreeningAnswer) -> ScreeningAnswerOut:
    return ScreeningAnswerOut.model_validate(row)


@router.get("/screening-answers", response_model=ScreeningAnswerListResponse)
def list_screening_answers(
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
) -> ScreeningAnswerListResponse:
    rows = session.scalars(
        select(CandidateScreeningAnswer)
        .where(CandidateScreeningAnswer.user_id == candidate.id)
        .order_by(CandidateScreeningAnswer.updated_at.desc())
    ).all()
    return ScreeningAnswerListResponse(data=[_row_out(r) for r in rows])


@router.put("/screening-answers", response_model=ScreeningAnswerUpsertResponse)
def upsert_screening_answer(
    body: ScreeningAnswerUpsertIn,
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
) -> ScreeningAnswerUpsertResponse:
    if body.answer_type not in ANSWER_TYPES:
        raise HTTPException(status_code=422, detail="Invalid answer_type")
    normalized, digest = screening_question_hash(body.raw_question_label)
    if not normalized:
        raise HTTPException(status_code=422, detail="Question label empty after normalization")

    existing = session.scalars(
        select(CandidateScreeningAnswer).where(
            CandidateScreeningAnswer.user_id == candidate.id,
            CandidateScreeningAnswer.normalized_question_hash == digest,
        )
    ).first()
    now = datetime.now(timezone.utc)
    if existing is None:
        row = CandidateScreeningAnswer(
            id=uuid4(),
            user_id=candidate.id,
            normalized_question_hash=digest,
            normalized_question_text=normalized,
            raw_question_label=body.raw_question_label.strip(),
            answer_value=body.answer_value.strip(),
            answer_type=body.answer_type,
            source="user_verified",
            created_at=now,
            updated_at=now,
        )
        session.add(row)
    else:
        row = existing
        row.normalized_question_text = normalized
        row.raw_question_label = body.raw_question_label.strip()
        row.answer_value = body.answer_value.strip()
        row.answer_type = body.answer_type
        row.source = "user_verified"
        row.updated_at = now
    session.commit()
    session.refresh(row)
    return ScreeningAnswerUpsertResponse(data=_row_out(row))


@router.delete("/screening-answers/{answer_id}")
def delete_screening_answer(
    answer_id: UUID,
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
) -> dict[str, bool]:
    row = session.get(CandidateScreeningAnswer, answer_id)
    if row is None or row.user_id != candidate.id:
        raise HTTPException(status_code=404, detail="Screening answer not found")
    session.delete(row)
    session.commit()
    return {"ok": True}


@router.get(
    "/applications/autofill-context/{job_id}",
    response_model=AutofillContextResponse,
)
def get_autofill_context(
    job_id: UUID,
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
) -> AutofillContextResponse:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")

    answers = session.scalars(
        select(CandidateScreeningAnswer)
        .where(CandidateScreeningAnswer.user_id == candidate.id)
        .order_by(CandidateScreeningAnswer.updated_at.desc())
    ).all()
    return AutofillContextResponse(
        data=AutofillContextOut(
            verified_facts=build_verified_facts(candidate, session=session),
            screening_answers=[_row_out(r) for r in answers],
            tailored_resume=tailored_resume_meta(
                session, candidate_id=candidate.id, job_id=job_id
            ),
        )
    )
