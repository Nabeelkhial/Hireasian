"""Rate limiter: Redis fixed window shared by all API workers; in-process sliding window fallback."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status

from app.platform.redis_client import mark_redis_down, redis_client

_LOCK = Lock()
_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def reset_rate_limits() -> None:
    """Clear buckets — used by tests so suites do not trip shared windows."""
    with _LOCK:
        _BUCKETS.clear()


def check_rate_limit(key: str, *, limit: int, window_seconds: int) -> None:
    if (os.getenv("HIREASIAN_DISABLE_RATE_LIMIT") or "").strip() in ("1", "true", "yes"):
        return
    client = redis_client()
    if client is not None:
        try:
            bucket = f"rl:{key}:{int(time.time()) // window_seconds}"
            count = client.incr(bucket)
            if count == 1:
                client.expire(bucket, window_seconds)
            if count > limit:
                _too_many(limit, window_seconds)
            return
        except HTTPException:
            raise
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    now = time.monotonic()
    cutoff = now - window_seconds
    with _LOCK:
        q = _BUCKETS[key]
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            _too_many(limit, window_seconds)
        q.append(now)


def _too_many(limit: int, window_seconds: int) -> None:
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Too many attempts — wait a moment and try again ({limit} per {window_seconds}s).",
        headers={"Retry-After": str(window_seconds)},
    )


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"
