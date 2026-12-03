"""In-memory push token registry — lab stub; delivery status always blocked."""

from __future__ import annotations

from datetime import datetime, timezone
from threading import Lock
from typing import Any
from uuid import UUID

_TOKENS: dict[str, dict[str, Any]] = {}
_LOCK = Lock()


def register_push_token(
    *,
    candidate_id: UUID,
    token: str,
    platform: str | None = None,
) -> dict[str, Any]:
    key = f"{candidate_id}:{token[:24]}"
    row = {
        "candidate_id": str(candidate_id),
        "token_preview": token[:8] + "…" if len(token) > 8 else token,
        "platform": (platform or "unknown").strip().lower()[:32],
        "delivery_status": "blocked",
        "detail": "Push delivery not wired — token stored for future Expo/APNs/FCM",
        "registered_at": datetime.now(timezone.utc).isoformat(),
    }
    with _LOCK:
        _TOKENS[key] = row
    return row


def list_push_tokens(candidate_id: UUID) -> list[dict[str, Any]]:
    cid = str(candidate_id)
    with _LOCK:
        return [v for v in _TOKENS.values() if v.get("candidate_id") == cid]