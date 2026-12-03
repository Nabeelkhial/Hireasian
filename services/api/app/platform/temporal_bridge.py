"""Temporal bridge — execute registered workflows as activities when Temporal is up."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

logger = logging.getLogger(__name__)

TASK_QUEUE = os.getenv("TEMPORAL_TASK_QUEUE", "hireasian-workflows")
WORKFLOW_NAME = "HireAsianNamedWorkflow"


def temporal_enabled() -> bool:
    return os.getenv("TEMPORAL_ENABLED", "0").lower() in {"1", "true", "yes"}


def temporal_host() -> str:
    return os.getenv("TEMPORAL_HOST", "localhost:7233")


def temporal_namespace() -> str:
    return os.getenv("TEMPORAL_NAMESPACE", "default")


async def _execute_async(name: str, key: str, input: dict[str, Any]) -> Any:
    try:
        from temporalio.client import Client
    except ImportError as exc:
        raise RuntimeError("temporalio not installed") from exc

    from app.platform.temporal_workflows import HireAsianNamedWorkflow

    client = await Client.connect(temporal_host(), namespace=temporal_namespace())
    # Workflow id must be unique; include name+key, sanitize
    wf_id = f"ha-{name}-{key}".replace(":", "-")[:200]
    return await client.execute_workflow(
        HireAsianNamedWorkflow.run,
        args=[name, key, input],
        id=wf_id,
        task_queue=TASK_QUEUE,
    )


def execute_via_temporal(name: str, key: str, input: dict[str, Any]) -> Any:
    """Blocking helper for sync FastAPI routes. Raises on failure (caller may fall back)."""
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None
    if loop and loop.is_running():
        # Sync endpoint inside async server — run in a new loop in a thread is safer,
        # but for MVP use nest via asyncio.run in a fresh loop when possible.
        import concurrent.futures

        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(lambda: asyncio.run(_execute_async(name, key, input))).result(
                timeout=float(os.getenv("TEMPORAL_TIMEOUT_SEC", "60"))
            )
    return asyncio.run(_execute_async(name, key, input))
