"""Run: uv run python -m app.platform.temporal_worker"""

from __future__ import annotations

import asyncio
import logging

import app.workflows  # noqa: F401 — register handlers
from app.platform.temporal_bridge import TASK_QUEUE, temporal_host, temporal_namespace
from app.platform.temporal_workflows import HireAsianNamedWorkflow, run_handler_activity

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("hireasian.temporal_worker")


async def main() -> None:
    from temporalio.client import Client
    from temporalio.worker import Worker

    client = await Client.connect(temporal_host(), namespace=temporal_namespace())
    worker = Worker(
        client,
        task_queue=TASK_QUEUE,
        workflows=[HireAsianNamedWorkflow],
        activities=[run_handler_activity],
    )
    logger.info("temporal worker listening queue=%s host=%s", TASK_QUEUE, temporal_host())
    await worker.run()


if __name__ == "__main__":
    asyncio.run(main())
