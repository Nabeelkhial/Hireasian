"""Continuous board sync scheduler — Redis locks + due-board polling.

Temporal remains optional (TEMPORAL_ENABLED). This scheduler runs in the
existing outbox worker process when INGESTION_SCHEDULER_ENABLED=1.
"""

from __future__ import annotations

import logging
import os
import random
import threading
import time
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
    return max(1, min(64, int(os.getenv("INGESTION_BOARD_CONCURRENCY", "3"))))


def tick_max_boards() -> int:
    return max(1, int(os.getenv("INGESTION_TICK_MAX_BOARDS", str(board_concurrency() * 10))))


# Refresh tiers (design §8.1): boards whose jobs just changed are re-checked every 15 min,
# boards with jobs but no change hourly, empty boards every 6 h. A board moves between tiers
# on every sync, so a quiet board that starts posting is back to 15 min after one check.
def tier_seconds(tier: str) -> int:
    defaults = {"hot": 900, "warm": 3600, "cold": 21600}
    return max(300, int(os.getenv(f"INGESTION_{tier.upper()}_SECONDS", str(defaults[tier]))))


def refresh_interval(*, changed: bool, jobs_fetched: int) -> int:
    if changed:
        return tier_seconds("hot")
    return tier_seconds("warm") if jobs_fetched else tier_seconds("cold")


# Per-provider pacing, after career-ops `_host-pacing.mjs`: all Workday tenants share one
# rate-limited edge, so cap the family, not each host.
# ponytail: per-process semaphores; move to a Redis limiter when collectors run as several processes.
_PROVIDER_LIMITS = {"workday": 4}
_provider_sems: dict[str, threading.BoundedSemaphore] = {}
_sems_lock = threading.Lock()


def _provider_sem(provider: str) -> threading.BoundedSemaphore:
    with _sems_lock:
        if provider not in _provider_sems:
            default = int(os.getenv("INGESTION_PROVIDER_CONCURRENCY", "8"))
            _provider_sems[provider] = threading.BoundedSemaphore(_PROVIDER_LIMITS.get(provider, default))
        return _provider_sems[provider]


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


def schedule_next(
    board: CompanyBoard, *, ok: bool, changed: bool | None = None, jobs_fetched: int | None = None
) -> None:
    now = datetime.now(timezone.utc)
    if ok and changed is not None:
        board.sync_interval_seconds = refresh_interval(changed=changed, jobs_fetched=jobs_fetched or 0)
    interval = int(board.sync_interval_seconds or default_interval_seconds())
    if not ok:
        interval = _backoff_seconds(int(board.consecutive_failures or 1), interval)
    else:
        interval = int(interval * random.uniform(0.9, 1.1))  # spread boards so syncs don't arrive in waves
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
        up = outcome.upsert
        changed = bool(up and (up.inserted or up.updated or up.expired))
        schedule_next(board, ok=outcome.ok, changed=changed, jobs_fetched=outcome.jobs_fetched)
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
            "unchanged": outcome.unchanged,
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


def _paced_sync(board_id: uuid.UUID, provider: str) -> dict[str, Any]:
    with _provider_sem(provider):
        return sync_one_board(board_id)


def run_scheduler_tick(*, max_boards: int | None = None) -> dict[str, Any]:
    """Pick due boards and sync with concurrency limits. Never raises."""
    if not scheduler_enabled():
        return {"skipped": True, "reason": "scheduler_disabled"}

    engine = make_engine()
    session = SessionLocal(bind=engine)
    try:
        boards = due_boards(session, limit=max_boards or tick_max_boards())
        ids = [b.id for b in boards]
        providers = {b.id: b.provider for b in boards}
    finally:
        session.close()

    if not ids:
        return {"skipped": False, "attempted": 0, "results": []}

    results: list[dict[str, Any]] = []
    conc = board_concurrency()
    with ThreadPoolExecutor(max_workers=conc) as pool:
        futs = {pool.submit(_paced_sync, bid, providers[bid]): bid for bid in ids[: max_boards or len(ids)]}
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


def seed_registry_if_empty() -> dict[str, int] | None:
    """Fresh database: load the vendored employer registry so the collector has boards to sync."""
    from hireasian_ingestion.registry import import_registry

    from hireasian_ingestion.registry import schedule_unscheduled_registry_boards

    with SessionLocal(bind=make_engine()) as session:
        if session.scalar(select(CompanyBoard.id).limit(1)) is not None:
            # Existing database: schedule boards whose provider gained an importer since loading.
            n = schedule_unscheduled_registry_boards(session)
            if n:
                logger.info("registry_boards_scheduled count=%s", n)
            return None
        stats = import_registry(session, activate=True)
    logger.info("registry_seeded %s", stats)
    return stats


def log_low_sent_rate() -> list[dict[str, Any]]:
    """Hourly: WARN (one JSON line, for log alerting) when a site's last-24h autonomous sent rate drops."""
    import json

    from app.api.v1.admin_ops import low_sent_rate_alerts, outcome_summary, outcome_rows

    try:
        with SessionLocal(bind=make_engine()) as session:
            since = datetime.now(timezone.utc) - timedelta(hours=24)
            alerts = low_sent_rate_alerts(outcome_summary(outcome_rows(session, since)))
    except Exception:  # noqa: BLE001 - monitoring must never stop the collector
        logger.exception("autonomous_apply_outcome_check_failed")
        return []
    for a in alerts:
        logger.warning(json.dumps({"msg": "autonomous_apply_sent_rate_low", "window_hours": 24, **a}))
    return alerts


def run_forever() -> None:
    """Collector loop: drain due boards back to back; sleep only when nothing is due."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    seed_registry_if_empty()
    next_outcome_check = 0.0
    while True:
        if time.monotonic() >= next_outcome_check:
            log_low_sent_rate()
            next_outcome_check = time.monotonic() + 3600
        result = run_scheduler_tick()
        if result.get("skipped") or not result.get("attempted"):
            time.sleep(tick_seconds())


if __name__ == "__main__":
    run_forever()
