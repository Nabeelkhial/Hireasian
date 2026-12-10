"""Cache for model answers, so repeating the same request costs nothing.

Key = hash of (owner scope, task, provider, model, prompt text, output limit, format). The prompt
text includes the system prompt, so editing a prompt (a new prompt version) misses the cache by
itself. The owner scope is the candidate id (or the caller's user id): one candidate's resume or
answer can never be served to another. Only successful, tool-free answers are cached.
Redis when REDIS_URL answers, else an in-process store (lost on restart, per worker).
"""

from __future__ import annotations

import hashlib
import json
import os
import time
from collections import OrderedDict
from typing import Any

from app.platform.redis_client import mark_redis_down, redis_client

_LOCAL: OrderedDict[str, tuple[float, dict[str, Any]]] = OrderedDict()
_LOCAL_MAX = 2000  # ponytail: bounded in-process LRU; Redis is the real cache in production


def ttl_seconds() -> int:
    try:
        return max(0, int(os.getenv("AI_CACHE_TTL_SECONDS") or 7 * 24 * 3600))
    except ValueError:
        return 7 * 24 * 3600


def cache_key(*, scope: str, task: str, provider: str, model: str, parts: list[Any]) -> str:
    blob = json.dumps([scope, task, provider, model, parts], sort_keys=True, default=str)
    return "ai:v1:" + hashlib.sha256(blob.encode()).hexdigest()


def get(key: str) -> dict[str, Any] | None:
    client = redis_client()
    if client is not None:
        try:
            raw = client.get(key)
            return json.loads(raw) if raw else None
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    hit = _LOCAL.get(key)
    if not hit:
        return None
    expires, value = hit
    if time.monotonic() > expires:
        _LOCAL.pop(key, None)
        return None
    _LOCAL.move_to_end(key)
    return value


def put(key: str, value: dict[str, Any]) -> None:
    ttl = ttl_seconds()
    if ttl == 0:
        return
    client = redis_client()
    if client is not None:
        try:
            client.setex(key, ttl, json.dumps(value, default=str))
            return
        except Exception as exc:  # noqa: BLE001
            mark_redis_down(exc)
    _LOCAL[key] = (time.monotonic() + ttl, value)
    _LOCAL.move_to_end(key)
    while len(_LOCAL) > _LOCAL_MAX:
        _LOCAL.popitem(last=False)


def clear_local() -> None:
    _LOCAL.clear()
