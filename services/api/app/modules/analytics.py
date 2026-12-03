"""Analytics event stubs — never send PII (names, emails, resume text, RTW, amounts)."""

from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger("hireasian.analytics")


def capture(event: str, *, properties: dict[str, Any] | None = None) -> None:
    props = properties or {}
    # Soft allow-list guard against accidental PII keys
    blocked = {"email", "name", "first", "last", "resume", "password", "amount", "work_auth"}
    safe = {k: v for k, v in props.items() if k.lower() not in blocked}
    logger.info("analytics event=%s props=%s", event, safe)
    # Optional PostHog sink — never claimed sent when blocked
    try:
        from app.modules.analytics_sink import capture_to_sink, posthog_status

        if posthog_status().get("configured"):
            distinct = str(safe.get("distinct_id") or safe.get("candidate_id") or "anonymous")
            capture_to_sink(event, distinct_id=distinct, properties=safe)
    except Exception:  # noqa: BLE001 — sink must never break product paths
        logger.debug("analytics_sink.skipped", exc_info=True)
