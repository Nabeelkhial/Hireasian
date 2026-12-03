from __future__ import annotations

import logging
import time
from collections.abc import Callable
from typing import Any

logger = logging.getLogger(__name__)

_HANDLERS: dict[str, Callable[[dict[str, Any]], Any]] = {}


def register_workflow(name: str, handler: Callable[[dict[str, Any]], Any]) -> None:
    _HANDLERS[name] = handler


def get_handler(name: str) -> Callable[[dict[str, Any]], Any] | None:
    return _HANDLERS.get(name)


def _run_inline(
    name: str,
    key: str,
    input: dict[str, Any],
    *,
    max_attempts: int,
) -> Any:
    handler = _HANDLERS.get(name)
    if handler is None:
        raise KeyError(f"Unknown workflow: {name}")

    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            logger.info("workflow.start name=%s key=%s attempt=%s engine=inline", name, key, attempt)
            result = handler(input)
            logger.info("workflow.done name=%s key=%s engine=inline", name, key)
            return result
        except Exception as exc:  # noqa: BLE001 — retry then surface
            last_exc = exc
            logger.warning(
                "workflow.retry name=%s key=%s attempt=%s err=%s",
                name,
                key,
                attempt,
                exc,
            )
            if attempt < max_attempts:
                time.sleep(0.05 * attempt)
    assert last_exc is not None
    raise last_exc


def run_workflow(
    name: str,
    key: str,
    input: dict[str, Any],
    *,
    max_attempts: int = 3,
) -> Any:
    """Durable-workflow seam.

    - Default: in-process retries (always works offline).
    - When TEMPORAL_ENABLED=1 and worker is up: execute via Temporal, fall back inline on errors.
    """
    from app.platform.temporal_bridge import execute_via_temporal, temporal_enabled

    if temporal_enabled():
        try:
            logger.info("workflow.start name=%s key=%s engine=temporal", name, key)
            result = execute_via_temporal(name, key, input)
            logger.info("workflow.done name=%s key=%s engine=temporal", name, key)
            return result
        except Exception as exc:  # noqa: BLE001
            logger.warning(
                "workflow.temporal_fallback name=%s key=%s err=%s",
                name,
                key,
                exc,
            )
    return _run_inline(name, key, input, max_attempts=max_attempts)
