"""Interview prep plan and mock session helpers."""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.interview_intelligence import InterviewMockAnswer, InterviewMockSession
from app.models.job import Job
from app.modules.interview_intelligence.questions import build_questions
from app.modules.interview_intelligence.story_seeds import build_story_seeds
from app.modules.interview_intelligence.star_eval import evaluate_star_answer
from app.modules.interview_intelligence.versions import ENGINE_VERSION


def build_interview_plan(*, job: Job) -> dict[str, Any]:
    questions = build_questions(job=job, job_id=str(job.id))
    return {
        "engine_version": ENGINE_VERSION,
        "job_id": str(job.id),
        "job_title": job.title,
        "company_name": job.company_name,
        "question_count": len(questions),
        "questions": questions,
        "disclaimer": (
            "Questions are grounded in this job listing and your confirmed resume facts. "
            "Practice feedback does not predict interview outcomes."
        ),
    }


def create_mock_session(
    session: Session,
    *,
    candidate_id: UUID,
    job: Job,
    facts: list[Any],
) -> InterviewMockSession:
    plan = build_interview_plan(job=job)
    plan["story_seeds"] = build_story_seeds(facts)
    row = InterviewMockSession(
        id=uuid4(),
        candidate_id=candidate_id,
        job_id=job.id,
        engine_version=ENGINE_VERSION,
        status="in_progress",
        current_index=0,
        plan=plan,
        question_count=len(plan["questions"]),
    )
    session.add(row)
    session.flush()
    return row


def session_public(row: InterviewMockSession, *, answers: list[InterviewMockAnswer] | None = None) -> dict[str, Any]:
    plan = dict(row.plan or {})
    questions = list(plan.get("questions") or [])
    idx = row.current_index
    current = questions[idx] if idx < len(questions) else None
    return {
        "session_id": str(row.id),
        "job_id": str(row.job_id),
        "status": row.status,
        "engine_version": row.engine_version,
        "current_index": idx,
        "question_count": row.question_count,
        "current_question": current,
        "story_seeds": plan.get("story_seeds") or [],
        "job_title": plan.get("job_title"),
        "company_name": plan.get("company_name"),
        "disclaimer": plan.get("disclaimer"),
        "answers": [
            {
                "answer_id": str(a.id),
                "question_id": a.question_id,
                "question_index": a.question_index,
                "evaluation": a.evaluation,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in (answers or [])
        ],
    }


def record_answer(
    session: Session,
    *,
    mock_session: InterviewMockSession,
    question_id: str,
    answer_text: str,
    facts: list[Any],
) -> tuple[InterviewMockAnswer, dict[str, Any]]:
    plan = mock_session.plan or {}
    questions = list(plan.get("questions") or [])
    idx = mock_session.current_index
    if idx >= len(questions):
        raise ValueError("session_complete")
    expected = questions[idx]
    if expected.get("question_id") != question_id:
        raise ValueError("question_mismatch")

    evaluation = evaluate_star_answer(answer_text=answer_text, facts=facts)
    ans = InterviewMockAnswer(
        id=uuid4(),
        session_id=mock_session.id,
        question_id=question_id,
        question_index=idx,
        answer_text=answer_text.strip(),
        evaluation=evaluation,
    )
    session.add(ans)

    mock_session.current_index = idx + 1
    if mock_session.current_index >= len(questions):
        mock_session.status = "completed"
    session.flush()
    return ans, evaluation


def load_session_answers(session: Session, session_id: UUID) -> list[InterviewMockAnswer]:
    return list(
        session.scalars(
            select(InterviewMockAnswer)
            .where(InterviewMockAnswer.session_id == session_id)
            .order_by(InterviewMockAnswer.question_index)
        ).all()
    )