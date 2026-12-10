"""AI usage recording — in-memory + optional persistent rows. Never stores prompts or keys."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy.orm import Session

from app.modules.ai_gateway.gateway import append_meter_row

logger = logging.getLogger(__name__)


def record_ai_usage(
    *,
    session: Session | None = None,
    user_id: str | None = None,
    organization_id: UUID | str | None = None,
    candidate_id: UUID | str | None = None,
    provider: str = "",
    model: str = "",
    request_type: str = "",
    tokens_in: int = 0,
    tokens_out: int = 0,
    total_tokens: int | None = None,
    duration_ms: float | None = None,
    success: bool = False,
    provider_request_id: str | None = None,
    estimated_cost_usd: float | None = None,
    cost_is_estimate: bool = True,
    status: str = "",
    detail: str | None = None,
    meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    total = total_tokens if total_tokens is not None else int(tokens_in) + int(tokens_out)
    row = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "user_id": user_id,
        "organization_id": str(organization_id) if organization_id else None,
        "candidate_id": str(candidate_id) if candidate_id else None,
        "provider": provider,
        "model": model,
        "task": request_type,
        "request_type": request_type,
        "tokens_in": int(tokens_in),
        "tokens_out": int(tokens_out),
        "total_tokens": int(total),
        "duration_ms": duration_ms,
        "success": success,
        "provider_request_id": provider_request_id,
        "cost_usd": estimated_cost_usd,
        "cost_is_estimate": cost_is_estimate,
        "status": status,
        # Never include prompt/response bodies in ordinary usage logs
        "meta": {k: v for k, v in (meta or {}).items() if k not in ("prompt", "system", "text", "messages")},
    }
    append_meter_row(row)

    if session is not None:
        try:
            from app.models.ai_usage import AiUsageEvent

            org_uuid = None
            cand_uuid = None
            if organization_id:
                org_uuid = organization_id if isinstance(organization_id, UUID) else UUID(str(organization_id))
            if candidate_id:
                cand_uuid = candidate_id if isinstance(candidate_id, UUID) else UUID(str(candidate_id))
            event = AiUsageEvent(
                id=uuid4(),
                user_id=user_id,
                organization_id=org_uuid,
                candidate_id=cand_uuid,
                provider=provider or "",
                model=model or "",
                request_type=request_type or "",
                tokens_in=int(tokens_in),
                tokens_out=int(tokens_out),
                total_tokens=int(total),
                duration_ms=duration_ms,
                success=bool(success),
                provider_request_id=provider_request_id,
                estimated_cost_usd=estimated_cost_usd,
                cost_is_estimate=cost_is_estimate,
                status=status or "",
                detail=(detail or "")[:1000] if detail else None,
                meta=row["meta"],
            )
            session.add(event)
        except Exception as exc:  # noqa: BLE001
            logger.warning("ai_usage.persist_failed detail=%s", str(exc)[:200])

    return row


def usage_from_llm_result(
    live: dict[str, Any],
    *,
    session: Session | None = None,
    user_id: str | None = None,
    organization_id: UUID | str | None = None,
    candidate_id: UUID | str | None = None,
    request_type: str = "",
) -> dict[str, Any]:
    ok = live.get("status") == "ok"
    return record_ai_usage(
        session=session,
        user_id=user_id,
        organization_id=organization_id,
        candidate_id=candidate_id,
        provider=str(live.get("provider") or ""),
        model=str(live.get("model") or live.get("configured_model") or ""),
        request_type=request_type or str(live.get("task") or ""),
        tokens_in=int(live.get("tokens_in") or 0),
        tokens_out=int(live.get("tokens_out") or 0),
        total_tokens=int(live.get("total_tokens") or 0) or None,
        duration_ms=live.get("duration_ms"),
        success=ok,
        provider_request_id=live.get("provider_request_id"),
        estimated_cost_usd=live.get("cost_usd"),
        cost_is_estimate=bool(live.get("cost_is_estimate", True)),
        # "cached" rows cost nothing and don't count toward a candidate's limits
        status="cached" if live.get("cache_hit") else str(live.get("status") or ""),
        detail=None if ok else str(live.get("detail") or "")[:500],
        meta={"configured_model": live.get("configured_model")},
    )
