"""In-process autonomous apply queue drained by the worker loop.

Uses DB status=queued as the source of truth (no Redis required for v1).
Provider/candidate concurrency is enforced softly in-process.
"""

from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.modules.autonomous_apply.orchestrator import process_application

logger = logging.getLogger(__name__)

# Soft limits for a single worker tick
MAX_PER_TICK = 5
MAX_PER_CANDIDATE = 1


def drain_queue(session: Session, *, limit: int = MAX_PER_TICK) -> dict[str, Any]:
    rows = session.scalars(
        select(Application)
        .where(
            Application.application_mode == "autonomous",
            Application.status.in_(("queued", "failed_retryable")),
        )
        .order_by(Application.updated_at.asc())
        .limit(limit * 3)
    ).all()

    seen_owners: set[str] = set()
    processed: list[dict[str, Any]] = []
    for row in rows:
        if len(processed) >= limit:
            break
        if row.device_id in seen_owners:
            continue
        seen_owners.add(row.device_id)
        try:
            result = process_application(session, row.id)
            session.commit()
            processed.append({"application_id": str(row.id), **result})
        except Exception as exc:  # noqa: BLE001
            session.rollback()
            logger.warning("autonomous_apply_tick_failed id=%s err=%s", row.id, exc)
            processed.append({"application_id": str(row.id), "ok": False, "detail": str(exc)[:200]})

    return {"processed": len(processed), "results": processed}


def enqueue_process_now(session: Session, application_id: UUID) -> dict[str, Any]:
    result = process_application(session, application_id)
    session.commit()
    return result
