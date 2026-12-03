from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)

# In-memory meter for MVP; persistent rows via modules.llm.usage when session provided.
_METER: list[dict[str, Any]] = []

# Rough token estimates when no real provider is configured.
_TASK_TOKEN_ESTIMATES: dict[str, tuple[int, int]] = {
    "cv_parse": (6000, 1500),
    "job_normalise": (2000, 500),
    "tailor_application": (4000, 1500),
    "outreach_draft": (2000, 400),
    "career_assistant": (2500, 800),
    "resume_gap": (1500, 400),
    "resume_intelligence": (2000, 600),
    "recruiter_assistant": (3000, 900),
}


def last_meter_rows(limit: int = 50) -> list[dict[str, Any]]:
    return list(_METER[-limit:])


def append_meter_row(row: dict[str, Any]) -> None:
    _METER.append(row)


def clear_meter() -> None:
    _METER.clear()


def complete(
    task: str,
    schema: type[T],
    input: dict[str, Any],
    *,
    candidate_id: str | None = None,
    job_id: str | None = None,
    handler: Any | None = None,
    meter_override: dict[str, Any] | None = None,
) -> T:
    """All LLM calls go through here. Logs tokens/cost per candidate from day one.

    Without a provider key, `handler` (or a no-op default) produces structured output
    that still passes the schema — so evals and metering work offline.
    When a live provider returns usage, pass meter_override with real token/cost figures.
    """
    tokens_in, tokens_out = _TASK_TOKEN_ESTIMATES.get(task, (1000, 400))
    # Blended P is filled from real traffic later; record estimate at $1 / MTok.
    cost_usd = (tokens_in + tokens_out) / 1_000_000 * 1.0
    provider_mode = "offline_handler"
    provider = "offline"
    model = ""
    provider_request_id = None
    duration_ms = None
    if meter_override:
        if meter_override.get("tokens_in") is not None:
            tokens_in = int(meter_override["tokens_in"])
        if meter_override.get("tokens_out") is not None:
            tokens_out = int(meter_override["tokens_out"])
        if meter_override.get("cost_usd") is not None:
            cost_usd = float(meter_override["cost_usd"])
        else:
            cost_usd = (tokens_in + tokens_out) / 1_000_000 * 1.0
        provider_mode = str(meter_override.get("provider_mode") or "live")
        provider = str(meter_override.get("provider") or provider)
        model = str(meter_override.get("model") or "")
        provider_request_id = meter_override.get("provider_request_id")
        duration_ms = meter_override.get("duration_ms")

    raw: dict[str, Any]
    if handler is not None:
        raw = handler(input)
    else:
        raw = input.get("_fallback") or {}

    try:
        result = schema.model_validate(raw)
    except ValidationError:
        logger.warning("ai_gateway.validation_failed task=%s — retrying once", task)
        if handler is not None:
            raw = handler(input)
        try:
            result = schema.model_validate(raw)
        except ValidationError as exc:
            logger.error("ai_gateway.validation_gave_up task=%s", task)
            raise ValueError(f"LLM output failed schema for {task}") from exc

    _METER.append(
        {
            "ts": datetime.now(timezone.utc).isoformat(),
            "task": task,
            "candidate_id": candidate_id,
            "job_id": job_id,
            "tokens_in": tokens_in,
            "tokens_out": tokens_out,
            "cost_usd": round(cost_usd, 6),
            "cost_is_estimate": True,
            "provider_mode": provider_mode,
            "provider": provider,
            "model": model,
            "provider_request_id": provider_request_id,
            "duration_ms": duration_ms,
        }
    )
    logger.info(
        "ai_gateway.complete task=%s candidate=%s tokens=%s/%s cost=%s mode=%s provider=%s model=%s",
        task,
        candidate_id,
        tokens_in,
        tokens_out,
        cost_usd,
        provider_mode,
        provider,
        model,
    )
    return result
