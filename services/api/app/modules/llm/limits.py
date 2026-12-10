"""AI usage limits — candidate daily + organization monthly soft/hard caps."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session


def _int_env(name: str, default: int) -> int:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        return max(0, int(raw))
    except ValueError:
        return default


def candidate_daily_limit() -> int:
    return _int_env("AI_CANDIDATE_DAILY_LIMIT", 40)


def organization_monthly_token_limit() -> int:
    """0 = unlimited (summaries only). Default soft cap for free-tier protection."""
    return _int_env("AI_ORG_MONTHLY_TOKEN_LIMIT", 500_000)


def organization_monthly_request_limit() -> int:
    return _int_env("AI_ORG_MONTHLY_REQUEST_LIMIT", 5_000)


def check_organization_ai_quota(session: Session, organization_id: UUID) -> dict[str, Any]:
    """Raise 429 when org monthly request/token caps are exceeded (when limits > 0)."""
    from app.models.ai_usage import AiUsageEvent

    req_limit = organization_monthly_request_limit()
    tok_limit = organization_monthly_token_limit()
    if req_limit == 0 and tok_limit == 0:
        return {"enforced": False}

    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    row = session.execute(
        select(
            func.count(AiUsageEvent.id),
            func.coalesce(func.sum(AiUsageEvent.total_tokens), 0),
        ).where(
            AiUsageEvent.organization_id == organization_id,
            AiUsageEvent.created_at >= month_start,
        )
    ).one()
    requests = int(row[0] or 0)
    tokens = int(row[1] or 0)
    if req_limit > 0 and requests >= req_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Organization monthly AI request limit ({req_limit}) reached",
        )
    if tok_limit > 0 and tokens >= tok_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Organization monthly AI token limit ({tok_limit}) reached",
        )
    return {
        "enforced": True,
        "requests": requests,
        "tokens": tokens,
        "request_limit": req_limit,
        "token_limit": tok_limit,
    }


# --- Spend guard (2026-12-09). Every try_complete_llm call passes through budget_block_reason. ---


def _float_env(name: str, default: float) -> float:
    raw = (os.getenv(name) or "").strip()
    try:
        return max(0.0, float(raw)) if raw else default
    except ValueError:
        return default


def ai_enabled() -> bool:
    """Kill switch: AI_ENABLED=false stops every model call; the app falls back to deterministic results."""
    return (os.getenv("AI_ENABLED") or "true").strip().lower() not in ("0", "false", "no", "off")


def global_daily_budget_usd() -> float:
    return _float_env("AI_DAILY_BUDGET_USD", 2.0)


def global_monthly_budget_usd() -> float:
    return _float_env("AI_MONTHLY_BUDGET_USD", 20.0)


def candidate_monthly_limit() -> int:
    return _int_env("AI_CANDIDATE_MONTHLY_LIMIT", 300)


def budget_block_reason(session: Session | None, candidate_id: UUID | str | None = None) -> str | None:
    """Why a model call must not run, or None. Spend is the sum of *estimated* costs in
    ai_usage_events (provider bills are not read). 0 disables a cap. Without a session only the
    kill switch is checked, so every caller should pass one."""
    if not ai_enabled():
        return "ai_disabled"
    if session is None:
        return None
    from app.models.ai_usage import AiUsageEvent

    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = day_start.replace(day=1)

    def spend_since(start: datetime) -> float:
        return float(
            session.scalar(
                select(func.coalesce(func.sum(AiUsageEvent.estimated_cost_usd), 0.0)).where(
                    AiUsageEvent.created_at >= start
                )
            )
            or 0.0
        )

    daily, monthly = global_daily_budget_usd(), global_monthly_budget_usd()
    if daily > 0 and spend_since(day_start) >= daily:
        return "global_daily_budget"
    if monthly > 0 and spend_since(month_start) >= monthly:
        return "global_monthly_budget"
    if candidate_id:
        cand = candidate_id if isinstance(candidate_id, UUID) else UUID(str(candidate_id))

        def calls_since(start: datetime) -> int:
            return int(
                session.scalar(
                    select(func.count(AiUsageEvent.id)).where(
                        AiUsageEvent.candidate_id == cand,
                        AiUsageEvent.created_at >= start,
                        # refused calls and cache hits don't use up the allowance
                        AiUsageEvent.status.notin_(("blocked", "cached")),
                    )
                )
                or 0
            )

        if candidate_daily_limit() > 0 and calls_since(day_start) >= candidate_daily_limit():
            return "candidate_daily_limit"
        if candidate_monthly_limit() > 0 and calls_since(month_start) >= candidate_monthly_limit():
            return "candidate_monthly_limit"
    return None
