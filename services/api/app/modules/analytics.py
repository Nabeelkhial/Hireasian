"""Analytics event stubs — never send PII (names, emails, resume text, RTW, amounts)."""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger("hireasian.analytics")


import re

# Whole keys, and key parts split on "_"/"-" ("candidate_email", "access_token", "first_name").
_BLOCKED_KEYS = {"first", "last", "amount", "work_auth", "rtw"}
_BLOCKED_PARTS = {"email", "phone", "password", "token", "secret", "name", "resume", "address", "salary"}
_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


def scrub(props: dict[str, Any]) -> dict[str, Any]:
    """Drop PII-looking keys and any value that looks like an email address."""
    out: dict[str, Any] = {}
    for k, v in props.items():
        key = str(k).lower()
        if key in _BLOCKED_KEYS or _BLOCKED_PARTS & set(re.split(r"[_\-]", key)):
            continue
        if isinstance(v, str) and _EMAIL.search(v):
            continue
        out[k] = v
    return out


def capture(event: str, *, properties: dict[str, Any] | None = None) -> None:
    safe = scrub(properties or {})
    logger.info("analytics event=%s props=%s", event, safe)
    # Optional PostHog sink — never claimed sent when blocked
    try:
        from app.modules.analytics_sink import capture_to_sink, posthog_status

        if posthog_status().get("configured"):
            distinct = str(safe.get("distinct_id") or safe.get("candidate_id") or "anonymous")
            capture_to_sink(event, distinct_id=distinct, properties=safe)
    except Exception:  # noqa: BLE001 — sink must never break product paths
        logger.debug("analytics_sink.skipped", exc_info=True)
