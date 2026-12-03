"""Operational authorization for /ops routes — never public."""

from __future__ import annotations

import hmac
import os

from fastapi import Header, HTTPException, status


def require_ops_auth(
    x_ops_token: str | None = Header(default=None, alias="X-Ops-Token"),
    authorization: str | None = Header(default=None),
) -> None:
    """Require HIREASIAN_OPS_TOKEN via X-Ops-Token or Bearer.

    If the env var is unset in production-like deploys, all ops calls fail closed.
    Local/dev: set HIREASIAN_OPS_TOKEN (compose defaults to a known dev value).
    """
    expected = (os.getenv("HIREASIAN_OPS_TOKEN") or "").strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Ops API disabled — HIREASIAN_OPS_TOKEN not configured",
        )
    provided = (x_ops_token or "").strip()
    if not provided and authorization and authorization.lower().startswith("bearer "):
        provided = authorization.split(" ", 1)[1].strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Ops authorization required",
        )
