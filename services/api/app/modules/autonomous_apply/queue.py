"""Autonomous apply queue drained by the worker loop.

DB status is the source of truth; rows are claimed with SKIP LOCKED so worker replicas
can run in parallel.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.modules.autonomous_apply.orchestrator import process_application

logger = logging.getLogger(__name__)

# Soft limits for a single worker tick
MAX_PER_TICK = 5
MAX_PER_CANDIDATE = 1
# A claimed row still "preparing" after this long belongs to a dead worker; take it back.
# Rows stuck in "submitting" are never reclaimed: the employer may already have them.
STALE_CLAIM = timedelta(minutes=15)


def claim_batch(session: Session, *, limit: int = MAX_PER_TICK) -> list[UUID]:
    """Lock due rows (SKIP LOCKED), mark them preparing and commit, so parallel workers never
    process the same application twice. One row per candidate per tick."""
    now = datetime.now(timezone.utc)
    rows = session.scalars(
        select(Application)
        .where(
            Application.application_mode == "autonomous",
            or_(
                Application.status.in_(("queued", "failed_retryable")),
                and_(Application.status == "preparing", Application.updated_at < now - STALE_CLAIM),
            ),
            # Employer-throttled rows sleep until their window opens.
            # ponytail: unindexed JSON filter; promote to an indexed column when the queue is big.
            or_(
                Application.execution["throttled_until"].as_string().is_(None),
                Application.execution["throttled_until"].as_string() <= now.isoformat(),
            ),
        )
        # First come, first served by swipe time.
        .order_by(Application.created_at.asc())
        .limit(limit * 3)
        .with_for_update(skip_locked=True)
    ).all()
    seen_owners: set[str] = set()
    claimed: list[UUID] = []
    for row in rows:
        if len(claimed) >= limit or row.device_id in seen_owners:
            continue
        seen_owners.add(row.device_id)
        row.status = "preparing"
        row.updated_at = now
        row.execution = {**(row.execution or {}), "claimed_at": now.isoformat()}
        claimed.append(row.id)
    session.commit()
    return claimed


def drain_queue(session: Session, *, limit: int = MAX_PER_TICK) -> dict[str, Any]:
    processed: list[dict[str, Any]] = []
    for app_id in claim_batch(session, limit=limit):
        try:
            result = process_application(session, app_id)
            session.commit()
            processed.append({"application_id": str(app_id), **result})
        except Exception as exc:  # noqa: BLE001
            session.rollback()
            logger.warning("autonomous_apply_tick_failed id=%s err=%s", app_id, exc)
            processed.append({"application_id": str(app_id), "ok": False, "detail": str(exc)[:200]})

    return {"processed": len(processed), "results": processed}


def enqueue_process_now(session: Session, application_id: UUID) -> dict[str, Any]:
    result = process_application(session, application_id)
    session.commit()
    return result
