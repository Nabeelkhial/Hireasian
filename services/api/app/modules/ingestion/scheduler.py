"""Continuous board sync scheduler — Redis locks + due-board polling.

Temporal remains optional (TEMPORAL_ENABLED). This scheduler runs in the
existing outbox worker process when INGESTION_SCHEDULER_ENABLED=1.
"""

from __future__ import annotations

import logging
import os
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db import SessionLocal, make_engine
from app.models.company_board import CompanyBoard

logger = logging.getLogger(__name__)

LOCK_PREFIX = "hireasian:ingestion:board:"
STALE_LOCK_SECONDS = 30 * 60


def scheduler_enabled() -> bool:
    return os.getenv("INGESTION_SCHEDULER_ENABLED", "0").lower() not in {"0", "false", "no"}


def tick_seconds() -> int:
    return max(10, int(os.getenv("INGESTION_TICK_SECONDS", "60")))


def board_concurrency() -> int:
    return max(1, min(16, int(os.getenv("INGESTION_BOARD_CONCURRENCY", "3"))))


def default_interval_seconds() -> int:
    return max(300, int(os.getenv("INGESTION_DEFAULT_INTERVAL_SECONDS", "3600")))


def _redis():
    url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    try:
        import redis

        client = redis.Redis.from_url(url, decode_responses=True, socket_connect_timeout=2)
        client.ping()
        return client
    except Exception as exc:  # noqa: BLE001
        logger.warning("redis unavailable for ingestion locks: %s", exc)
        return None


def try_acquire_board_lock(board_id: uuid.UUID, *, ttl_seconds: int = STALE_LOCK_SECONDS) -> str | None:
    """Return lock token if acquired; None if another sync holds the lock."""
    token = uuid.uuid4().hex
    client = _redis()
    key = f"{LOCK_PREFIX}{board_id}"
    if client is None:
        # Fallback: DB advisory lock via sync_lock_token (best-effort, single worker)
        return token
    acquired = client.set(key, token, nx=True, ex=ttl_seconds)
    return token if acquired else None


def release_board_lock(board_id: uuid.UUID, token: str) -> None:
    client = _redis()
    if client is None:
        return
    key = f"{LOCK_PREFIX}{board_id}"
    pipe = client.pipeline(True)
    try:
        current = client.get(key)
        if current == token:
            client.delete(key)
    finally:
        pipe.reset()


def _backoff_seconds(failures: int, base: int) -> int:
    # Exponential backoff capped at 24h
    return min(24 * 3600, base * (2 ** min(max(failures, 0), 8)))


def update_reliability(board: CompanyBoard, *, ok: bool, jobs_fetched: int) -> None:
    prev = board.reliability_score if board.reliability_score is not None else 70
    if ok:
        board.reliability_score = min(100, prev + 3)
        board.last_jobs_fetched = jobs_fetched
    else:
        board.reliability_score = max(0, prev - 8)


def schedule_next(board: CompanyBoard, *, ok: bool) -> None:
    now = datetime.now(timezone.utc)
    interval = int(board.sync_interval_seconds or default_interval_seconds())
    if not ok:
        interval = _backoff_seconds(int(board.consecutive_failures or 1), interval)
    board.next_sync_at = now + timedelta(seconds=interval)


def due_boards(session: Session, *, limit: int = 20) -> list[CompanyBoard]:
    now = datetime.now(timezone.utc)
    stale_before = now - timedelta(seconds=STALE_LOCK_SECONDS)
    stmt = (
        select(CompanyBoard)
        .where(
            CompanyBoard.is_active.is_(True),
            or_(CompanyBoard.next_sync_at.is_(None), CompanyBoard.next_sync_at <= now),
            or_(CompanyBoard.sync_locked_at.is_(None), CompanyBoard.sync_locked_at < stale_before),
        )
        .order_by(CompanyBoard.next_sync_at.asc().nulls_first())
        .limit(limit)
    )
    return list(session.scalars(stmt).all())


def sync_one_board(board_id: uuid.UUID) -> dict[str, Any]:
    """Sync a single board with lock + timeout isolation."""
    engine = make_engine()
    session = SessionLocal(bind=engine)
    token: str | None = None
    try:
        board = session.get(CompanyBoard, board_id)
        if board is None or not board.is_active:
            return {"ok": False, "error": "board_missing_or_inactive", "board_id": str(board_id)}

        token = try_acquire_board_lock(board_id)
        if token is None:
            return {
                "ok": False,
                "error": "lock_held",
                "board_id": str(board_id),
                "provider": board.provider,
            }

        board.sync_locked_at = datetime.now(timezone.utc)
        board.sync_lock_token = token
        session.commit()

        from hireasian_ingestion.sync import sync_board

        # Refresh after commit
        board = session.get(CompanyBoard, board_id)
        assert board is not None
        timeout = int(board.timeout_seconds or 60)
        # sync_board itself is sync HTTP; wrap with executor timeout
        with ThreadPoolExecutor(max_workers=1) as pool:
            fut = pool.submit(sync_board, session, board, expire_missing=True)
            try:
                outcome = fut.result(timeout=timeout)
            except Exception as exc:  # noqa: BLE001
                update_reliability(board, ok=False, jobs_fetched=0)
                schedule_next(board, ok=False)
                board.sync_locked_at = None
                board.sync_lock_token = None
                session.commit()
                return {
                    "ok": False,
                    "error": f"timeout_or_error:{exc}",
                    "board_id": str(board_id),
                    "provider": board.provider,
                }

        update_reliability(board, ok=outcome.ok, jobs_fetched=outcome.jobs_fetched)
        schedule_next(board, ok=outcome.ok)
        board.sync_locked_at = None
        board.sync_lock_token = None
        session.commit()
        return {
            "ok": outcome.ok,
            "board_id": str(board_id),
            "provider": board.provider,
            "company": board.company_name,
            "jobs_fetched": outcome.jobs_fetched,
            "error": outcome.error,
            "upsert": None
            if outcome.upsert is None
            else {
                "inserted": outcome.upsert.inserted,
                "updated": outcome.upsert.updated,
                "merged": outcome.upsert.jobs_merged,
                "expired": outcome.upsert.expired,
                "quarantined": outcome.upsert.quarantined,
            },
        }
    finally:
        if token is not None:
            release_board_lock(board_id, token)
        session.close()


def run_scheduler_tick(*, max_boards: int | None = None) -> dict[str, Any]:
    """Pick due boards and sync with concurrency limits. Never raises."""
    if not scheduler_enabled():
        return {"skipped": True, "reason": "scheduler_disabled"}

    engine = make_engine()
    session = SessionLocal(bind=engine)
    try:
        boards = due_boards(session, limit=max_boards or board_concurrency() * 3)
        ids = [b.id for b in boards]
    finally:
        session.close()

    if not ids:
        return {"skipped": False, "attempted": 0, "results": []}

    results: list[dict[str, Any]] = []
    conc = board_concurrency()
    with ThreadPoolExecutor(max_workers=conc) as pool:
        futs = {pool.submit(sync_one_board, bid): bid for bid in ids[: max_boards or len(ids)]}
        for fut in as_completed(futs):
            try:
                results.append(fut.result())
            except Exception as exc:  # noqa: BLE001
                results.append({"ok": False, "error": str(exc), "board_id": str(futs[fut])})

    ok_n = sum(1 for r in results if r.get("ok"))
    logger.info(
        "ingestion_tick attempted=%s succeeded=%s failed=%s",
        len(results),
        ok_n,
        len(results) - ok_n,
    )
    return {"skipped": False, "attempted": len(results), "succeeded": ok_n, "results": results}


def enqueue_board_now(session: Session, board: CompanyBoard) -> None:
    """Mark board due immediately (manual resync)."""
    board.next_sync_at = datetime.now(timezone.utc)
    session.add(board)
    session.commit()
