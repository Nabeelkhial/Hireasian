"""Simple in-process rate limiter (per-key sliding window)."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status

_LOCK = Lock()
_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def reset_rate_limits() -> None:
    """Clear buckets — used by tests so suites do not trip shared windows."""
    with _LOCK:
        _BUCKETS.clear()


def check_rate_limit(key: str, *, limit: int, window_seconds: int) -> None:
    if (os.getenv("HIREASIAN_DISABLE_RATE_LIMIT") or "").strip() in ("1", "true", "yes"):
        return
    now = time.monotonic()
    cutoff = now - window_seconds
    with _LOCK:
        q = _BUCKETS[key]
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    "Too many attempts — wait a moment and try again "
                    f"({limit} per {window_seconds}s)."
                ),
                headers={"Retry-After": str(window_seconds)},
            )
        q.append(now)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"
