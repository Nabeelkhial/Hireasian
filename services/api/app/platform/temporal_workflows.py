"""Temporal workflow + activity definitions (optional runtime)."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

try:
    from temporalio import activity, workflow
    from temporalio.common import RetryPolicy
except ImportError as exc:  # pragma: no cover
    raise ImportError(
        "temporalio is required for the Temporal worker. "
        "Install with: cd services/api && uv add temporalio"
    ) from exc


@activity.defn(name="hireasian.run_handler")
def run_handler_activity(name: str, input: dict[str, Any]) -> Any:
    """Activity wraps the same in-process registered handlers."""
    from app.platform.workflow import get_handler

    handler = get_handler(name)
    if handler is None:
        raise KeyError(f"Unknown workflow: {name}")
    return handler(input)


@workflow.defn(name="HireAsianNamedWorkflow")
class HireAsianNamedWorkflow:
    @workflow.run
    async def run(self, name: str, key: str, input: dict[str, Any]) -> Any:
        # key kept for observability / future idempotency memo
        _ = key
        return await workflow.execute_activity(
            run_handler_activity,
            args=[name, input],
            start_to_close_timeout=timedelta(seconds=120),
            retry_policy=RetryPolicy(maximum_attempts=3),
        )
