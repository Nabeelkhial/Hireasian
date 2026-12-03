"""External analytics sink (PostHog) — BLOCKED without credentials.

Never claims delivery when the sink is offline.
"""

from __future__ import annotations

import json
import logging
import os
import urllib.error
import urllib.request
from typing import Any

logger = logging.getLogger("hireasian.analytics_sink")


def posthog_status() -> dict[str, Any]:
    key = (os.getenv("POSTHOG_API_KEY") or os.getenv("NEXT_PUBLIC_POSTHOG_KEY") or "").strip()
    host = (os.getenv("POSTHOG_HOST") or "https://app.posthog.com").rstrip("/")
    return {
        "provider": "posthog",
        "configured": bool(key),
        "status": "ready" if key else "blocked",
        "host": host,
        "detail": None if key else "POSTHOG_API_KEY not set",
    }


def capture_to_sink(event: str, *, distinct_id: str, properties: dict[str, Any] | None = None) -> dict[str, Any]:
    status = posthog_status()
    if not status["configured"]:
        return {
            "status": "blocked",
            "provider": "posthog",
            "detail": status["detail"],
        }
    key = (os.getenv("POSTHOG_API_KEY") or "").strip()
    host = status["host"]
    payload = {
        "api_key": key,
        "event": event,
        "distinct_id": distinct_id,
        "properties": properties or {},
    }
    req = urllib.request.Request(
        f"{host}/capture/",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return {
                "status": "sent" if resp.status < 300 else "failed",
                "provider": "posthog",
                "http_status": resp.status,
            }
    except urllib.error.HTTPError as exc:
        return {"status": "failed", "provider": "posthog", "detail": f"HTTP {exc.code}"}
    except Exception as exc:  # noqa: BLE001
        logger.warning("posthog.capture_failed event=%s err=%s", event, exc)
        return {"status": "failed", "provider": "posthog", "detail": str(exc)}
