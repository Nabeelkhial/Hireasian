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
