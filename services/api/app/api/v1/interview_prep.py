"""Interview Intelligence (lab) — prep plan and text mock sessions."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_candidate
from app.db import get_session
from app.models.candidate import Candidate
from app.models.interview_intelligence import InterviewMockSession
from app.models.job import Job
from app.modules.billing.plans import has_active_plan
from app.modules.interview_intelligence.sessions import (
    build_interview_plan,
    create_mock_session,
    load_session_answers,
    record_answer,
    session_public,
)
from app.modules.interview_intelligence.story_seeds import build_story_seeds
from app.modules.profile.resume_ready import candidate_has_ready_resume

router = APIRouter(tags=["interview-intelligence"])


def _require_mock_entitlement(candidate: Candidate) -> None:
    if not has_active_plan(candidate):
        raise HTTPException(
            status_code=402,
            detail="Subscribe to unlock mock interview practice",
        )
    if not candidate_has_ready_resume(candidate):
        raise HTTPException(
            status_code=422,
            detail="Add and confirm your resume before mock interview practice",
        )


def _get_job(session: Session, job_id: UUID) -> Job:
    job = session.get(Job, job_id)
    if job is None or not job.is_active:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


def _get_owned_session(
    session: Session, session_id: UUID, candidate: Candidate
) -> InterviewMockSession:
    row = session.get(InterviewMockSession, session_id)
    if row is None or row.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Session not found")
    return row


class PlanResponse(BaseModel):
    data: dict


class CreateSessionIn(BaseModel):
    job_id: UUID


class AnswerIn(BaseModel):
    question_id: str = Field(min_length=1, max_length=64)
    answer_text: str = Field(min_length=1, max_length=8000)


@router.post("/jobs/{job_id}/interview-prep/plan", response_model=PlanResponse)
def interview_prep_plan(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> PlanResponse:
    _require_mock_entitlement(candidate)
    job = _get_job(session, job_id)
    plan = build_interview_plan(job=job)
    plan["story_seeds"] = build_story_seeds(candidate.resume_facts or [])
    return PlanResponse(data=plan)


@router.post("/interview-mock/sessions", response_model=PlanResponse)
def create_session(
    body: CreateSessionIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> PlanResponse:
    _require_mock_entitlement(candidate)
    job = _get_job(session, body.job_id)
    row = create_mock_session(
        session,
        candidate_id=candidate.id,
        job=job,
        facts=candidate.resume_facts or [],
    )
    session.commit()
    answers = load_session_answers(session, row.id)
    return PlanResponse(data=session_public(row, answers=answers))


@router.post("/interview-mock/sessions/{session_id}/answers", response_model=PlanResponse)
def submit_answer(
    session_id: UUID,
    body: AnswerIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> PlanResponse:
    _require_mock_entitlement(candidate)
    row = _get_owned_session(session, session_id, candidate)
    if row.status == "completed":
        raise HTTPException(status_code=409, detail="Session already completed")
    try:
        _, evaluation = record_answer(
            session,
            mock_session=row,
            question_id=body.question_id,
            answer_text=body.answer_text,
            facts=candidate.resume_facts or [],
        )
    except ValueError as exc:
        code = str(exc)
        if code == "question_mismatch":
            raise HTTPException(status_code=422, detail="Question does not match current step") from exc
        if code == "session_complete":
            raise HTTPException(status_code=409, detail="No more questions in this session") from exc
        raise HTTPException(status_code=422, detail="Invalid answer") from exc
    session.commit()
    session.refresh(row)
    answers = load_session_answers(session, row.id)
    data = session_public(row, answers=answers)
    data["last_evaluation"] = evaluation
    return PlanResponse(data=data)


@router.get("/interview-mock/sessions/{session_id}", response_model=PlanResponse)
def get_session(
    session_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> PlanResponse:
    _require_mock_entitlement(candidate)
    row = _get_owned_session(session, session_id, candidate)
    answers = load_session_answers(session, row.id)
    return PlanResponse(data=session_public(row, answers=answers))