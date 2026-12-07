"""Employer protection: per-employer caps across all users, plus a 429 circuit breaker.

Caps are counted in Redis so every worker replica shares them. Without Redis (dev, tests) the
counts live in this process.
"""

from __future__ import annotations

import os
import time
from collections import defaultdict
from threading import Lock
from typing import Any

from app.platform.redis_client import mark_redis_down, redis_client

WAIT_LIMIT_SECONDS = 48 * 3600  # throttled applications wait this long (FCFS), then hand off
BREAKER_SECONDS = 3600

_local: dict[str, int] = defaultdict(int)
_local_lock = Lock()


def _caps() -> tuple[tuple[str, int, int], ...]:
    return (
        ("h", 3600, int(os.getenv("APPLY_EMPLOYER_PER_HOUR", "20"))),
        ("d", 86400, int(os.getenv("APPLY_EMPLOYER_PER_DAY", "200"))),
    )


def employer_key(job: Any) -> str:
    board = getattr(job, "company_board_id", None)
    return str(board) if board else (getattr(job, "company_name", "") or "unknown").strip().lower()


def _incr(key: str, ttl: int) -> int:
    client = redis_client()
    if client is not None:
        try:
            n = client.incr(key)
            if n == 1:
                client.expire(key, ttl)
            return int(n)
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    # ponytail: per-process fallback; only correct with one worker. Redis is required in prod.
    with _local_lock:
        _local[key] += 1
        return _local[key]


def _decr(key: str) -> None:
    client = redis_client()
    if client is not None:
        try:
            client.decr(key)
            return
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    with _local_lock:
        _local[key] -= 1


def take_slot(job: Any, *, now: float | None = None) -> int:
    """Reserve one submit for this employer. 0 = granted, else seconds until the next window."""
    now = time.time() if now is None else now
    emp = employer_key(job)
    taken: list[str] = []
    for name, window, cap in _caps():
        key = f"thr:emp:{emp}:{name}:{int(now) // window}"
        taken.append(key)
        if _incr(key, window) > cap:
            for k in taken:
                _decr(k)
            return window - int(now) % window
    return 0


def release_slot(job: Any, *, now: float | None = None) -> None:
    """Give a slot back when the submit never reached the employer."""
    now = time.time() if now is None else now
    emp = employer_key(job)
    for name, window, _cap in _caps():
        _decr(f"thr:emp:{emp}:{name}:{int(now) // window}")


def trip_breaker(job: Any) -> None:
    key = f"thr:cb:{employer_key(job)}"
    client = redis_client()
    if client is not None:
        try:
            client.set(key, "1", ex=BREAKER_SECONDS)
            return
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    with _local_lock:
        _local[key] = int(time.time()) + BREAKER_SECONDS


def breaker_open(job: Any) -> bool:
    key = f"thr:cb:{employer_key(job)}"
    client = redis_client()
    if client is not None:
        try:
            return bool(client.exists(key))
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    with _local_lock:
        return _local.get(key, 0) > time.time()


def reset_local() -> None:
    with _local_lock:
        _local.clear()
