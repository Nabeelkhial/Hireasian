"""Plain-text guards for candidate profile fields (SEC-03)."""

from __future__ import annotations

import re

from fastapi import HTTPException

_HTMLISH = re.compile(r"[<>]|javascript:|data:text/html", re.I)
_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def sanitize_plain_text(value: str, *, field: str, max_len: int = 200) -> str:
    """Reject HTML/script markup; keep unicode names (e.g. Sofía)."""
    text = (value or "").strip()
    if not text:
        return ""
    if _HTMLISH.search(text) or _CTRL.search(text):
        raise HTTPException(
            status_code=422,
            detail=f"{field} must be plain text without HTML or script markup",
        )
    if len(text) > max_len:
        raise HTTPException(status_code=422, detail=f"{field} is too long (max {max_len})")
    return text
