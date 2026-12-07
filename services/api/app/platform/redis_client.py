"""Shared Redis client for cross-process limits (rate limits, apply throttles)."""

from __future__ import annotations

import logging
import os
import time
from functools import lru_cache

logger = logging.getLogger(__name__)

_RETRY_AFTER_SECONDS = 30
_down_until = 0.0


@lru_cache(maxsize=None)
def _client_for(url: str):
    import redis

    return redis.Redis.from_url(url, decode_responses=True, socket_connect_timeout=1, socket_timeout=1)


def redis_client():
    """Client when REDIS_URL is set and Redis answered recently, else None (callers fall back)."""
    url = (os.getenv("REDIS_URL") or "").strip()
    if not url or time.monotonic() < _down_until:
        return None
    return _client_for(url)


def mark_redis_down(exc: Exception) -> None:
    # ponytail: back off 30s after an error so a dead Redis doesn't add a timeout to every request.
    global _down_until
    _down_until = time.monotonic() + _RETRY_AFTER_SECONDS
    logger.warning("redis unavailable, using in-process fallback for %ss: %s", _RETRY_AFTER_SECONDS, exc)
