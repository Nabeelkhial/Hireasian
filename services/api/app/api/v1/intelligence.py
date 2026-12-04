"""Candidate intelligence, match explanations, recommendations, career assistant."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import get_current_candidate, owner_key_from_headers
from app.db import get_session
from app.models.ai_chat import AiConversation, AiMessage
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.analytics import capture
from app.modules.assistant.career import answer_career_question
from app.modules.intelligence.profile import build_candidate_intelligence
from app.modules.intelligence.resume_intel import analyze_resume, job_resume_gap
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION
from app.modules.matching.rank_additive import RANK_ALGORITHM_VERSION
from app.modules.matching.recommend import recommend_jobs
from app.modules.matching.score import explain_for_candidate
from app.modules.ai_gateway.gateway import last_meter_rows
from app.modules.ops_auth import require_ops_auth
from app.modules.profile.resume_generate import render_html, render_pdf_bytes
from app.modules.rate_limit import check_rate_limit, client_ip

router = APIRouter(tags=["intelligence"])

# Soft usage limits (per candidate / UTC day)
_ASSISTANT_DAILY_LIMIT = 40


class IntelligenceOut(BaseModel):
    data: dict[str, Any]


class MatchOut(BaseModel):
    data: dict[str, Any]


class RecommendationsOut(BaseModel):
    data: list[dict[str, Any]]
    meta: dict[str, Any]


class ResumeIntelOut(BaseModel):
    data: dict[str, Any]


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: UUID | None = None
    job_id: UUID | None = None


class ChatOut(BaseModel):
    conversation_id: UUID
    message_id: UUID
    reply: dict[str, Any]


class ChatHistoryOut(BaseModel):
    conversation_id: UUID
    messages: list[dict[str, Any]]


def _assistant_count_today(session: Session, candidate_id: UUID) -> int:
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return int(
        session.scalar(
            select(func.count())
            .select_from(AiMessage)
            .join(AiConversation, AiConversation.id == AiMessage.conversation_id)
            .where(
                AiConversation.candidate_id == candidate_id,
                AiMessage.role == "user",
                AiMessage.created_at >= start,
            )
        )
        or 0
    )


@router.get("/me/intelligence", response_model=IntelligenceOut)
def my_intelligence(
    candidate: Candidate = Depends(get_current_candidate),
) -> IntelligenceOut:
    data = build_candidate_intelligence(
        profile=candidate.profile,
        resume_facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
        resume_status=candidate.resume_status,
        country=candidate.country,
        updated_at=candidate.updated_at,
    )
    return IntelligenceOut(data=data)


@router.get("/me/resume-intelligence", response_model=ResumeIntelOut)
def my_resume_intelligence(
    candidate: Candidate = Depends(get_current_candidate),
    session: Session = Depends(get_session),
    enrich: bool = Query(default=True),
) -> ResumeIntelOut:
    from app.modules.intelligence.resume_intel import enrich_resume_analysis_with_llm

    data = analyze_resume(
        profile=candidate.profile,
        resume_facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
        resume_text=candidate.resume_text,
        resume_status=candidate.resume_status,
    )
    if enrich:
        data = enrich_resume_analysis_with_llm(
            data,
            resume_text=candidate.resume_text,
            session=session,
            candidate_id=candidate.id,
        )
        session.commit()
    return ResumeIntelOut(data=data)


@router.get("/jobs/{job_id}/match", response_model=MatchOut)
def job_match(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> MatchOut:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    expl = explain_for_candidate(
        job,
        profile=candidate.profile,
        facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
    )
    gap = job_resume_gap(
        job=job,
        profile=candidate.profile,
        resume_facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
    )
    payload = expl.to_dict()
    payload["resume_gap"] = gap
    capture(
        "job_match_explained",
        properties={
            "job_id": str(job_id),
            "score": expl.overall_score,
            "algorithm": expl.algorithm_version,
        },
    )
    return MatchOut(data=payload)


@router.get("/recommendations", response_model=RecommendationsOut)
def recommendations(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    owner_key: str = Depends(owner_key_from_headers),
    mode: str = Query(default="best", pattern="^(best|recent|skills|markets|preferences)$"),
    limit: int = Query(default=20, ge=1, le=50),
    shadow_rank: int = Query(default=0, ge=0, le=1),
) -> RecommendationsOut:
    shadow_on = shadow_rank == 1
    data = recommend_jobs(
        session,
        candidate,
        owner_key=owner_key,
        limit=limit,
        mode=mode,
        shadow_rank_enabled=shadow_on,
    )
    capture(
        "recommendations_served",
        properties={
            "mode": mode,
            "count": len(data),
            "algorithm": MATCH_ALGORITHM_VERSION,
            "shadow_rank": shadow_on,
        },
    )
    meta: dict[str, Any] = {
        "count": len(data),
        "mode": mode,
        "algorithm_version": MATCH_ALGORITHM_VERSION,
        "excluded": "dismissed_saved_applied",
    }
    if shadow_on:
        meta["shadow_rank_algorithm"] = RANK_ALGORITHM_VERSION
        meta["shadow_rank_note"] = (
            "shadow_rank fields are lab-only; sort order still uses match-1.0 fit_score"
        )
    return RecommendationsOut(data=data, meta=meta)


@router.post("/assistant/chat", response_model=ChatOut)
def assistant_chat(
    body: ChatIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    owner_key: str = Depends(owner_key_from_headers),
) -> ChatOut:
    used = _assistant_count_today(session, candidate.id)
    if used >= _ASSISTANT_DAILY_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily assistant limit ({_ASSISTANT_DAILY_LIMIT}) reached",
        )

    conversation: AiConversation | None = None
    if body.conversation_id:
        conversation = session.get(AiConversation, body.conversation_id)
        if conversation is None or conversation.candidate_id != candidate.id:
            raise HTTPException(status_code=404, detail="Conversation not found")
    else:
        conversation = AiConversation(
            id=uuid4(),
            candidate_id=candidate.id,
            title=(body.message.strip()[:80] or "Career chat"),
        )
        session.add(conversation)
        session.flush()

    user_msg = AiMessage(
        id=uuid4(),
        conversation_id=conversation.id,
        role="user",
        content=body.message.strip()[:4000],
        message_meta={"job_id": str(body.job_id) if body.job_id else None},
    )
    session.add(user_msg)

    reply = answer_career_question(
        session,
        candidate,
        owner_key=owner_key,
        message=body.message,
        job_id=str(body.job_id) if body.job_id else None,
    )
    assistant_msg = AiMessage(
        id=uuid4(),
        conversation_id=conversation.id,
        role="assistant",
        content=str(reply.get("answer") or ""),
        message_meta=reply,
    )
    session.add(assistant_msg)
    conversation.updated_at = datetime.now(timezone.utc)
    session.commit()

    capture(
        "assistant_chat",
        properties={
            "conversation_id": str(conversation.id),
            "has_job": bool(body.job_id),
            "refs": reply.get("algorithm_refs"),
        },
    )
    return ChatOut(
        conversation_id=conversation.id,
        message_id=assistant_msg.id,
        reply=reply,
    )


@router.get("/assistant/conversations/{conversation_id}", response_model=ChatHistoryOut)
def assistant_history(
    conversation_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> ChatHistoryOut:
    conversation = session.get(AiConversation, conversation_id)
    if conversation is None or conversation.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Conversation not found")
    rows = session.scalars(
        select(AiMessage)
        .where(AiMessage.conversation_id == conversation_id)
        .order_by(AiMessage.created_at.asc())
        .limit(200)
    ).all()
    return ChatHistoryOut(
        conversation_id=conversation_id,
        messages=[
            {
                "id": str(m.id),
                "role": m.role,
                "content": m.content,
                "meta": m.message_meta if m.role == "assistant" else {},
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in rows
        ],
    )


@router.get("/ops/ai/usage", dependencies=[Depends(require_ops_auth)])
def ai_usage_meter(
    session: Session = Depends(get_session),
    limit: int = Query(default=50, ge=1, le=200),
) -> dict[str, Any]:
    """Ops meter snapshot — requires X-Ops-Token. Costs are estimates, not invoices."""
    from sqlalchemy import Integer, func

    from app.models.ai_usage import AiUsageEvent
    from app.modules.llm.provider import llm_provider_status

    rows = last_meter_rows(limit)
    cost = sum(float(r.get("cost_usd") or 0) for r in rows)
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    def _agg(since: datetime) -> dict[str, Any]:
        q = session.execute(
            select(
                func.count(AiUsageEvent.id),
                func.coalesce(func.sum(AiUsageEvent.tokens_in), 0),
                func.coalesce(func.sum(AiUsageEvent.tokens_out), 0),
                func.coalesce(func.sum(AiUsageEvent.estimated_cost_usd), 0.0),
                func.coalesce(func.sum(func.cast(AiUsageEvent.success, Integer)), 0),
            ).where(AiUsageEvent.created_at >= since)
        ).one()
        return {
            "requests": int(q[0] or 0),
            "tokens_in": int(q[1] or 0),
            "tokens_out": int(q[2] or 0),
            "estimated_cost_usd": round(float(q[3] or 0), 6),
            "successes": int(q[4] or 0),
        }

    try:
        daily = _agg(day_start)
        monthly = _agg(month_start)
        persistent = list(
            session.scalars(
                select(AiUsageEvent).order_by(AiUsageEvent.created_at.desc()).limit(limit)
            ).all()
        )
        persistent_rows = [
            {
                "id": str(e.id),
                "ts": e.created_at.isoformat() if e.created_at else None,
                "provider": e.provider,
                "model": e.model,
                "request_type": e.request_type,
                "tokens_in": e.tokens_in,
                "tokens_out": e.tokens_out,
                "total_tokens": e.total_tokens,
                "duration_ms": e.duration_ms,
                "success": e.success,
                "provider_request_id": e.provider_request_id,
                "estimated_cost_usd": e.estimated_cost_usd,
                "cost_is_estimate": e.cost_is_estimate,
                "status": e.status,
                "organization_id": str(e.organization_id) if e.organization_id else None,
                "candidate_id": str(e.candidate_id) if e.candidate_id else None,
                "user_id": e.user_id,
            }
            for e in persistent
        ]
    except Exception:  # noqa: BLE001
        daily = {"requests": 0, "note": "ai_usage_events unavailable"}
        monthly = daily
        persistent_rows = []

    return {
        "rows": rows,
        "persistent_rows": persistent_rows,
        "daily_summary": daily,
        "monthly_summary": monthly,
        "window_cost_usd_estimate": round(cost, 6),
        "provider": llm_provider_status(),
        "note": "estimated_cost_usd is not a billed amount; Groq free-tier quotas are not assumed unlimited",
    }


# ---------------------------------------------------------------------------
# Resume Intelligence V2 (additive — does not replace /me/resume-intelligence)
# ---------------------------------------------------------------------------


def _ri_muted(session: Session, candidate: Candidate) -> set[str]:
    from app.modules.suggestion_mutes.service import muted_keys

    return muted_keys(session, candidate, "ri_skill")


def _ri_public(
    session: Session, candidate: Candidate, row: Any, muted: set[str] | None = None
) -> dict[str, Any]:
    from app.modules.resume_intelligence_v2.service import snapshot_public

    return snapshot_public(
        row, muted_skills=muted if muted is not None else _ri_muted(session, candidate)
    )


def _jsri_muted(session: Session, candidate: Candidate, job: Job) -> set[str]:
    from app.modules.suggestion_mutes.service import muted_keys

    return muted_keys(session, candidate, "jsri_improvement", job.id)


def _jsri_public(
    session: Session,
    candidate: Candidate,
    job: Job,
    row: Any,
    *,
    with_match: bool = False,
    muted: set[str] | None = None,
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import snapshot_public

    return snapshot_public(
        row,
        match_1_0=_match_1_0_block(job, candidate) if with_match else None,
        muted=muted if muted is not None else _jsri_muted(session, candidate, job),
    )


def _tailor_muted(session: Session, candidate: Candidate, job: Job) -> set[str]:
    from app.modules.suggestion_mutes.service import muted_keys

    return muted_keys(session, candidate, "tailor_suggestion", job.id)


def _version_public(
    session: Session, candidate: Candidate, row: Any, muted: set[str] | None = None
) -> dict[str, Any]:
    from app.modules.job_resume_tailoring.service import version_public

    job = session.get(Job, row.job_id)
    if muted is None:
        muted = _tailor_muted(session, candidate, job) if job is not None else set()
    return version_public(row, muted)


_PREVIEW_HEADERS = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": (
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; frame-ancestors 'none'"
    ),
}


def _preview_response(html: str) -> HTMLResponse:
    return HTMLResponse(html, headers=dict(_PREVIEW_HEADERS))


class SkillReviewIn(BaseModel):
    skill_id: str = Field(min_length=1, max_length=128)
    decision: str = Field(pattern="^(confirm|reject)$")


@router.get("/me/resume-intelligence/v2")
def resume_intelligence_v2(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    refresh: bool = Query(default=False),
) -> dict[str, Any]:
    """Current-facts RI v2 snapshot (Resume Quality + evidence-backed skills).

    Idempotent on facts fingerprint + engine/ruleset + skill reviews.
    ``refresh=true`` forces a new historical row even when inputs match (ops/debug).
    """
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_public

    # Always align to current resume_facts (avoid returning a chronologically-latest
    # but factually stale snapshot after PUT /resumes/facts).
    row = analyze_and_store(session, candidate, force=bool(refresh))
    session.commit()
    return {"data": _ri_public(session, candidate, row)}


@router.post("/me/resume-intelligence/v2/analyze")
def resume_intelligence_v2_analyze(
    request: Request,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Recompute analysis. Idempotent on (facts_hash, version_bundle, skill_reviews)."""
    check_rate_limit(f"ri_analyze:{candidate.id}", limit=20, window_seconds=3600)
    check_rate_limit(f"ri_analyze_ip:{client_ip(request)}", limit=40, window_seconds=3600)
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    return {"data": _ri_public(session, candidate, row)}


@router.get("/me/resume-intelligence/v2/snapshots")
def resume_intelligence_v2_snapshots(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict[str, Any]:
    """Historical snapshots for the authenticated candidate (newest first)."""
    from app.modules.resume_intelligence_v2.service import list_snapshots, snapshot_public

    rows = list_snapshots(session, candidate, limit=limit)
    muted = _ri_muted(session, candidate)
    return {
        "data": [_ri_public(session, candidate, r, muted) for r in rows],
        "count": len(rows),
        "note": "Latest current-facts analysis uses GET /v2; this list is chronological history.",
    }


@router.get("/me/resume-intelligence/v2/snapshots/{snapshot_id}")
def resume_intelligence_v2_snapshot_by_id(
    snapshot_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Read one historical snapshot owned by the authenticated candidate."""
    from app.modules.resume_intelligence_v2.service import get_snapshot_for_candidate, snapshot_public

    row = get_snapshot_for_candidate(session, candidate, snapshot_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    return {"data": _ri_public(session, candidate, row)}


@router.get("/me/resume-intelligence/v2/quality")
def resume_intelligence_v2_quality(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    data = _ri_public(session, candidate, row)
    return {
        "data": data.get("resume_quality"),
        "snapshot_id": data.get("snapshot_id"),
        "source_facts_revision": data.get("source_facts_revision"),
        "completeness_intel_1_0_note": data.get("completeness_intel_1_0_note"),
    }


@router.get("/me/resume-intelligence/v2/skills")
def resume_intelligence_v2_skills(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    data = _ri_public(session, candidate, row)
    return {
        "data": data.get("skills"),
        "inferred_transferable": (data.get("skills") or {}).get("inferred_transferable"),
        "items_needing_review": data.get("items_needing_review"),
        "snapshot_id": data.get("snapshot_id"),
        "note": "Confidence is not proficiency. Transferable skills are inferred, not demonstrated.",
    }


@router.post("/me/resume-intelligence/v2/skills/review")
def resume_intelligence_v2_skill_review(
    body: SkillReviewIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Confirm/reject an extracted skill in the analysis layer (does not overwrite facts silently).

    To change authoritative resume text/facts, continue using PUT /api/v1/resumes/facts.
    """
    from app.modules.resume_intelligence_v2.service import apply_skill_review, snapshot_public

    try:
        row = apply_skill_review(
            session, candidate, skill_id=body.skill_id.strip(), decision=body.decision
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    session.commit()
    return {
        "data": _ri_public(session, candidate, row),
        "note": "Skill review recorded on analysis snapshot. Fact mutations use PUT /resumes/facts.",
    }



@router.post("/me/resume-intelligence/v2/items/{skill_id}/mute")
def resume_intelligence_v2_mute_item(
    skill_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Hide a review item from the candidate's list. Display-only; snapshot identity is unchanged."""
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_ids
    from app.modules.suggestion_mutes.service import mute

    key = skill_id.strip()
    row = analyze_and_store(session, candidate, force=False)
    if key not in snapshot_ids(row):
        raise HTTPException(status_code=422, detail="Unknown skill_id for current snapshot")
    mute(session, candidate, "ri_skill", key)
    session.commit()
    return {"data": _ri_public(session, candidate, row), "muted": True}


@router.delete("/me/resume-intelligence/v2/items/{skill_id}/mute")
def resume_intelligence_v2_unmute_item(
    skill_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.resume_intelligence_v2.service import analyze_and_store, snapshot_ids
    from app.modules.suggestion_mutes.service import unmute

    key = skill_id.strip()
    row = analyze_and_store(session, candidate, force=False)
    if key not in snapshot_ids(row) and key not in _ri_muted(session, candidate):
        raise HTTPException(status_code=422, detail="Unknown skill_id for current snapshot")
    unmute(session, candidate, "ri_skill", key)
    session.commit()
    return {"data": _ri_public(session, candidate, row), "muted": False}


# ---------------------------------------------------------------------------
# Job-Specific Resume Intelligence (rj-2.0.0) — side channel; match-1.0 frozen
# ---------------------------------------------------------------------------


class ImprovementDecisionIn(BaseModel):
    decision: str = Field(pattern="^(accept|reject|edit)$")


def _load_active_job(session: Session, job_id: UUID) -> Job:
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    if not job.is_active:
        raise HTTPException(
            status_code=410,
            detail={"code": "job_closed", "message": "This job is no longer open"},
        )
    return job


def _match_1_0_block(job: Job, candidate: Candidate) -> dict[str, Any]:
    expl = explain_for_candidate(
        job,
        profile=candidate.profile,
        facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
    )
    data = expl.to_dict()
    data["algorithm_version"] = MATCH_ALGORITHM_VERSION
    data["note"] = (
        "match-1.0 marketplace compatibility — separate from Job-Specific Resume Intelligence coverage"
    )
    return data


@router.get("/jobs/{job_id}/resume-analysis/v2")
def job_resume_analysis_v2(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    refresh: bool = Query(default=False),
) -> dict[str, Any]:
    """JSRI for this job + labelled match-1.0 block. Does not mutate resume facts."""
    from app.modules.job_specific_ri.service import analyze_and_store, snapshot_public

    job = _load_active_job(session, job_id)
    row = analyze_and_store(session, candidate, job, force=bool(refresh))
    session.commit()
    return {
        "data": _jsri_public(session, candidate, job, row, with_match=True),
        "note": "Job-Specific Resume Intelligence (rj-2.0.0). Not a hiring prediction.",
    }


@router.post("/jobs/{job_id}/resume-analysis/v2/analyze")
def job_resume_analysis_v2_analyze(
    job_id: UUID,
    request: Request,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    check_rate_limit(f"jsri_analyze:{candidate.id}", limit=30, window_seconds=3600)
    check_rate_limit(f"jsri_analyze_ip:{client_ip(request)}", limit=60, window_seconds=3600)
    from app.modules.job_specific_ri.service import analyze_and_store, snapshot_public

    job = _load_active_job(session, job_id)
    row = analyze_and_store(session, candidate, job, force=False)
    session.commit()
    return {
        "data": _jsri_public(session, candidate, job, row, with_match=True),
        "note": "Idempotent on facts + job description + skill reviews + engine versions.",
    }


@router.get("/jobs/{job_id}/resume-analysis/v2/snapshots")
def job_resume_analysis_v2_snapshots(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import list_snapshots, snapshot_public

    job = _load_active_job(session, job_id)
    rows = list_snapshots(session, candidate, job, limit=limit)
    muted = _jsri_muted(session, candidate, job)
    return {
        "data": [_jsri_public(session, candidate, job, r, muted=muted) for r in rows],
        "count": len(rows),
        "note": "Candidate-owned history for this job only.",
    }


@router.get("/jobs/{job_id}/resume-analysis/v2/snapshots/{snapshot_id}")
def job_resume_analysis_v2_snapshot_by_id(
    job_id: UUID,
    snapshot_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import get_snapshot_for_candidate, snapshot_public

    job = _load_active_job(session, job_id)
    row = get_snapshot_for_candidate(session, candidate, job, snapshot_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    return {"data": _jsri_public(session, candidate, job, row, with_match=True)}


@router.get("/jobs/{job_id}/resume-analysis/v2/requirements")
def job_resume_analysis_v2_requirements(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import analyze_and_store, snapshot_public

    job = _load_active_job(session, job_id)
    row = analyze_and_store(session, candidate, job, force=False)
    session.commit()
    data = _jsri_public(session, candidate, job, row)
    return {
        "data": data.get("requirements") or [],
        "extraction": data.get("extraction"),
        "snapshot_id": data.get("snapshot_id"),
        "note": "Requirements with evidence mappings. Not match-1.0.",
    }


@router.post("/jobs/{job_id}/resume-analysis/v2/improvements/{improvement_id}/decision")
def job_resume_analysis_v2_improvement_decision(
    job_id: UUID,
    improvement_id: str,
    body: ImprovementDecisionIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Record accept/reject/edit on an improvement — never mutates resume facts."""
    from app.modules.job_specific_ri.service import apply_improvement_decision, snapshot_public

    job = _load_active_job(session, job_id)
    try:
        row = apply_improvement_decision(
            session,
            candidate,
            job,
            improvement_id=improvement_id.strip(),
            decision=body.decision,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    session.commit()
    return {
        "data": _jsri_public(session, candidate, job, row, with_match=True),
        "note": "Decision stored only. Use PUT /resumes/facts to change authoritative resume content.",
    }



@router.post("/jobs/{job_id}/resume-analysis/v2/improvements/{improvement_id}/mute")
def job_resume_analysis_v2_mute_improvement(
    job_id: UUID,
    improvement_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import analyze_and_store, improvement_ids
    from app.modules.suggestion_mutes.service import mute

    job = _load_active_job(session, job_id)
    key = improvement_id.strip()
    row = analyze_and_store(session, candidate, job, force=False)
    if key not in improvement_ids(row):
        raise HTTPException(status_code=422, detail="Unknown improvement_id for this job")
    if key in (row.improvement_decisions or {}):
        raise HTTPException(status_code=409, detail="Improvement already decided")
    mute(session, candidate, "jsri_improvement", key, job.id)
    session.commit()
    return {"data": _jsri_public(session, candidate, job, row, with_match=True), "muted": True}


@router.delete("/jobs/{job_id}/resume-analysis/v2/improvements/{improvement_id}/mute")
def job_resume_analysis_v2_unmute_improvement(
    job_id: UUID,
    improvement_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_specific_ri.service import analyze_and_store, improvement_ids
    from app.modules.suggestion_mutes.service import unmute

    job = _load_active_job(session, job_id)
    key = improvement_id.strip()
    row = analyze_and_store(session, candidate, job, force=False)
    if key not in improvement_ids(row) and key not in _jsri_muted(session, candidate, job):
        raise HTTPException(status_code=422, detail="Unknown improvement_id for this job")
    unmute(session, candidate, "jsri_improvement", key, job.id)
    session.commit()
    return {"data": _jsri_public(session, candidate, job, row, with_match=True), "muted": False}


# ---------------------------------------------------------------------------
# Job-specific resume tailoring (tailor-1.0.0) — additive versions; never auto-overwrite master
# ---------------------------------------------------------------------------


class TailorSuggestionDecisionIn(BaseModel):
    decision: str = Field(pattern="^(accept|reject|edit)$")
    edited_text: str | None = None


class TailorDraftIn(BaseModel):
    force_new: bool = False


@router.post("/jobs/{job_id}/resume-versions")
def create_job_resume_version(
    job_id: UUID,
    request: Request,
    body: TailorDraftIn | None = None,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Create or reuse a draft job-specific resume from master + JSRI suggestions."""
    check_rate_limit(f"jsri_tailor:{candidate.id}", limit=30, window_seconds=3600)
    check_rate_limit(f"jsri_tailor_ip:{client_ip(request)}", limit=60, window_seconds=3600)
    from app.modules.job_resume_tailoring.service import create_or_get_draft, version_public

    job = _load_active_job(session, job_id)
    force = bool(body.force_new) if body else False
    row = create_or_get_draft(session, candidate, job, force_new=force)
    session.commit()
    return {
        "data": _version_public(session, candidate, row),
        "note": "Job-specific draft. Master resume unchanged until you explicitly promote it.",
    }


@router.get("/jobs/{job_id}/resume-versions")
def list_job_resume_versions(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    limit: int = Query(default=20, ge=1, le=50),
) -> dict[str, Any]:
    from app.modules.job_resume_tailoring.service import list_versions, version_public

    job = _load_active_job(session, job_id)
    rows = list_versions(session, candidate, job, limit=limit)
    muted = _tailor_muted(session, candidate, job)
    return {
        "data": [_version_public(session, candidate, r, muted) for r in rows],
        "count": len(rows),
        "note": "Candidate-owned version history for this job only.",
    }


@router.get("/jobs/{job_id}/resume-versions/{version_id}")
def get_job_resume_version(
    job_id: UUID,
    version_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_resume_tailoring.service import get_version_for_candidate, version_public

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")
    return {"data": _version_public(session, candidate, row)}


@router.post("/jobs/{job_id}/resume-versions/{version_id}/suggestions/{suggestion_id}/decision")
def decide_job_resume_suggestion(
    job_id: UUID,
    version_id: UUID,
    suggestion_id: str,
    body: TailorSuggestionDecisionIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    """Accept / reject / edit a suggestion. Never invents facts; edit text is integrity-checked."""
    from app.modules.job_resume_tailoring.service import (
        decide_suggestion,
        get_version_for_candidate,
        version_public,
    )

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")
    try:
        row = decide_suggestion(
            session,
            candidate,
            row,
            suggestion_id=suggestion_id.strip(),
            decision=body.decision,
            edited_text=body.edited_text,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    session.commit()
    return {
        "data": _version_public(session, candidate, row),
        "note": "Applied to this job-specific version only — master resume unchanged.",
    }



def _load_version_suggestion(
    session: Session, candidate: Candidate, job_id: UUID, version_id: UUID, suggestion_id: str
) -> tuple[Job, Any, dict[str, Any] | None]:
    from app.modules.job_resume_tailoring.service import get_version_for_candidate

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")
    match = next(
        (s for s in (row.suggestions or []) if s.get("suggestion_id") == suggestion_id.strip()),
        None,
    )
    return job, row, match


@router.post("/jobs/{job_id}/resume-versions/{version_id}/suggestions/{suggestion_id}/mute")
def mute_job_resume_suggestion(
    job_id: UUID,
    version_id: UUID,
    suggestion_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.suggestion_mutes.service import mute

    job, row, match = _load_version_suggestion(session, candidate, job_id, version_id, suggestion_id)
    if match is None:
        raise HTTPException(status_code=422, detail="Unknown suggestion_id for this version")
    if match.get("status") not in (None, "pending"):
        raise HTTPException(status_code=409, detail="Suggestion already decided")
    mute(session, candidate, "tailor_suggestion", suggestion_id.strip(), job.id)
    session.commit()
    return {"data": _version_public(session, candidate, row), "muted": True}


@router.delete("/jobs/{job_id}/resume-versions/{version_id}/suggestions/{suggestion_id}/mute")
def unmute_job_resume_suggestion(
    job_id: UUID,
    version_id: UUID,
    suggestion_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.suggestion_mutes.service import unmute

    job, row, match = _load_version_suggestion(session, candidate, job_id, version_id, suggestion_id)
    if match is None and suggestion_id.strip() not in _tailor_muted(session, candidate, job):
        raise HTTPException(status_code=422, detail="Unknown suggestion_id for this version")
    unmute(session, candidate, "tailor_suggestion", suggestion_id.strip(), job.id)
    session.commit()
    return {"data": _version_public(session, candidate, row), "muted": False}


@router.post("/jobs/{job_id}/resume-versions/{version_id}/approve")
def approve_job_resume_version(
    job_id: UUID,
    version_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.job_resume_tailoring.service import (
        approve_version,
        get_version_for_candidate,
        version_public,
    )

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")
    row = approve_version(session, candidate, row)
    session.commit()
    return {
        "data": _version_public(session, candidate, row),
        "note": "Approved for use with applications for this job. Master resume still unchanged.",
    }


@router.get("/jobs/{job_id}/resume-versions/{version_id}/preview")
def preview_job_resume_version(
    job_id: UUID,
    version_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> HTMLResponse:
    from app.modules.job_resume_tailoring.service import get_version_for_candidate

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")
    return _preview_response(render_html(candidate, row.document or {}))


@router.get("/jobs/{job_id}/resume-versions/{version_id}/export")
def export_job_resume_version(
    job_id: UUID,
    version_id: UUID,
    format: str = Query(default="pdf"),
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> Response:
    """Export job-specific version. PDF + markdown/HTML. DOCX export is not supported (upload-only)."""
    from app.modules.job_resume_tailoring.service import get_version_for_candidate

    job = _load_active_job(session, job_id)
    row = get_version_for_candidate(session, candidate, version_id)
    if row is None or row.job_id != job.id:
        raise HTTPException(status_code=404, detail="Resume version not found")

    fmt = format.lower().strip()
    if fmt == "docx":
        raise HTTPException(
            status_code=422,
            detail={
                "code": "docx_export_unsupported",
                "message": "DOCX export is not available — download PDF or markdown instead.",
            },
        )
    if fmt == "html":
        body = render_html(candidate, row.document or {})
        return Response(
            content=body.encode("utf-8"),
            media_type="text/html; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="hireasian-job-resume.html"'
            },
        )
    if fmt == "pdf":
        md = row.markdown or ""
        if not md.strip() and not (row.document or {}):
            raise HTTPException(status_code=404, detail="Version not ready to export")
        pdf = render_pdf_bytes(candidate, row.document or {})
        return Response(
            content=pdf,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="hireasian-job-resume.pdf"'
            },
        )
    md = row.markdown or ""
    if not md.strip():
        raise HTTPException(status_code=404, detail="Version not ready to export")
    return PlainTextResponse(
        md,
        media_type="text/markdown; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="hireasian-job-resume.md"'
        },
    )


# ---------------------------------------------------------------------------
# Career Potential Intelligence (cp-2.0.0) — additive; does not replace assistant
# ---------------------------------------------------------------------------


class CpiPlanCreateIn(BaseModel):
    pathway_id: str = Field(min_length=1, max_length=80)
    title: str = ""
    horizon: str = Field(default="medium", pattern="^(short|medium|long)$")
    body: dict[str, Any] = Field(default_factory=dict)
    snapshot_id: UUID | None = None


class CpiPlanPatchIn(BaseModel):
    title: str | None = None
    status: str | None = Field(default=None, pattern="^(active|completed|archived)$")
    horizon: str | None = Field(default=None, pattern="^(short|medium|long)$")
    pathway_id: str | None = None
    body: dict[str, Any] | None = None
    notes: str | None = None


class CpiMilestoneIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    due: str | None = None
    horizon_bucket: str | None = None


@router.get("/me/career-potential/v2")
def career_potential_v2(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    refresh: bool = Query(default=False),
) -> dict[str, Any]:
    from app.modules.career_potential.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=bool(refresh))
    session.commit()
    return {
        "data": snapshot_public(row),
        "note": "Career Potential Intelligence (cp-2.0.0). Not a hire or promotion prediction.",
    }


@router.post("/me/career-potential/v2/analyze")
def career_potential_v2_analyze(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    return {
        "data": snapshot_public(row),
        "note": "Idempotent on facts + engine + occupation/pathway pack versions.",
    }


@router.get("/me/career-potential/v2/snapshots")
def career_potential_v2_snapshots(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
    limit: int = Query(default=20, ge=1, le=100),
) -> dict[str, Any]:
    from app.modules.career_potential.service import list_snapshots, snapshot_public

    rows = list_snapshots(session, candidate, limit=limit)
    return {
        "data": [snapshot_public(r) for r in rows],
        "count": len(rows),
        "note": "Candidate-owned CPI history only.",
    }


@router.get("/me/career-potential/v2/snapshots/{snapshot_id}")
def career_potential_v2_snapshot_by_id(
    snapshot_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import get_snapshot_for_candidate, snapshot_public

    row = get_snapshot_for_candidate(session, candidate, snapshot_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    return {"data": snapshot_public(row)}


@router.get("/me/career-potential/v2/pathways")
def career_potential_v2_pathways(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    data = snapshot_public(row)
    return {
        "data": data.get("pathways") or [],
        "snapshot_id": data.get("snapshot_id"),
        "pathway_index": data.get("pathway_index") or {},
        "note": "Illustrative pathways — never guaranteed.",
    }


@router.get("/me/career-potential/v2/pathways/{pathway_id}")
def career_potential_v2_pathway_detail(
    pathway_id: str,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import analyze_and_store, snapshot_public

    row = analyze_and_store(session, candidate, force=False)
    session.commit()
    data = snapshot_public(row)
    match = next(
        (p for p in (data.get("pathways") or []) if p.get("pathway_id") == pathway_id),
        None,
    )
    if match is None:
        raise HTTPException(status_code=404, detail="Pathway not found for current analysis")
    return {"data": match, "snapshot_id": data.get("snapshot_id")}


@router.post("/me/career-potential/v2/plans")
def career_potential_v2_create_plan(
    body: CpiPlanCreateIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import create_plan, plan_public

    try:
        row = create_plan(
            session,
            candidate,
            pathway_id=body.pathway_id,
            title=body.title,
            horizon=body.horizon,
            body=body.body,
            snapshot_id=body.snapshot_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    session.commit()
    return {"data": plan_public(row), "note": "Plan created — resume facts unchanged."}


@router.get("/me/career-potential/v2/plans")
def career_potential_v2_list_plans(
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import list_plans, plan_public

    rows = list_plans(session, candidate)
    return {"data": [plan_public(r) for r in rows], "count": len(rows)}


@router.get("/me/career-potential/v2/plans/{plan_id}")
def career_potential_v2_get_plan(
    plan_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import get_plan_for_candidate, plan_public

    row = get_plan_for_candidate(session, candidate, plan_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    return {"data": plan_public(row)}


@router.patch("/me/career-potential/v2/plans/{plan_id}")
def career_potential_v2_patch_plan(
    plan_id: UUID,
    body: CpiPlanPatchIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import (
        get_plan_for_candidate,
        plan_public,
        update_plan,
    )

    row = get_plan_for_candidate(session, candidate, plan_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    try:
        row = update_plan(
            session,
            candidate,
            row,
            title=body.title,
            status=body.status,
            horizon=body.horizon,
            pathway_id=body.pathway_id,
            body=body.body,
            notes=body.notes,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    session.commit()
    return {"data": plan_public(row)}


@router.post("/me/career-potential/v2/plans/{plan_id}/milestones")
def career_potential_v2_add_milestone(
    plan_id: UUID,
    body: CpiMilestoneIn,
    session: Session = Depends(get_session),
    candidate: Candidate = Depends(get_current_candidate),
) -> dict[str, Any]:
    from app.modules.career_potential.service import (
        add_milestone,
        get_plan_for_candidate,
        plan_public,
    )

    row = get_plan_for_candidate(session, candidate, plan_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Plan not found")
    row = add_milestone(
        session,
        candidate,
        row,
        title=body.title,
        due=body.due,
        horizon_bucket=body.horizon_bucket,
    )
    session.commit()
    return {"data": plan_public(row)}
