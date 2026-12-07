from __future__ import annotations

import logging
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.job import Job
from app.modules.search.jobs_index import remove_job, upsert_job
from app.platform.outbox import Outbox

logger = logging.getLogger(__name__)


def _handle_side_effects(session: Session, row: Outbox) -> None:
    """Best-effort sinks (Typesense today). Failures must not block publish."""
    if row.aggregate_type == "job" and row.event_type in {
        "job.upserted",
        "job.indexed",
        "job.reported",
    }:
        try:
            job = session.get(Job, UUID(str(row.aggregate_id)))
            if job is None or not job.is_active:
                remove_job(row.aggregate_id)
            else:
                upsert_job(job)
        except Exception as exc:  # noqa: BLE001
            logger.warning("outbox side-effect failed id=%s err=%s", row.id, exc)


def publish_pending_outbox(session: Session, *, limit: int = 100) -> int:
    """MVP poller: side-effects then mark published.

    Phase 2 replaces the transport with Debezium → Kafka / Redpanda. Callers enqueue
    in the same transaction as writes; this function is safe to run on a timer.
    """
    rows = session.scalars(
        select(Outbox)
        .where(Outbox.status == "pending")
        .order_by(Outbox.created_at.asc())
        .limit(limit)
        # Parallel workers each take different rows (no-op on SQLite).
        .with_for_update(skip_locked=True)
    ).all()
    now = datetime.now(timezone.utc)
    for row in rows:
        logger.info(
            "outbox.publish type=%s aggregate=%s/%s payload_keys=%s",
            row.event_type,
            row.aggregate_type,
            row.aggregate_id,
            sorted((row.payload or {}).keys()),
        )
        _handle_side_effects(session, row)
        row.status = "published"
        row.published_at = now
    if rows:
        session.commit()
    return len(rows)
