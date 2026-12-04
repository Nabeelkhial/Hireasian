"""Refuse to boot production with placeholder secrets or unsafe CORS."""

from __future__ import annotations

import os
import sys

from app.settings import (
    KNOWN_DEFAULT_JWT_SECRETS,
    env_name,
    is_production,
    jwt_secret_raw,
)


def validate_production_config(*, exit_on_failure: bool = True) -> list[str]:
    """Return failure messages. When ``exit_on_failure`` and production, sys.exit(1)."""
    if not is_production():
        return []

    failures: list[str] = []

    secret = jwt_secret_raw()
    if not secret:
        failures.append("HIREASIAN_JWT_SECRET (or SUPABASE_JWT_SECRET / JWT_SECRET) is unset")
    elif secret.lower() in {s.lower() for s in KNOWN_DEFAULT_JWT_SECRETS}:
        failures.append("JWT signing secret is a known development default")

    db = (os.getenv("DATABASE_URL") or "").strip()
    if not db:
        failures.append("DATABASE_URL is unset")

    cors = (os.getenv("CORS_ORIGINS") or "").strip()
    if not cors:
        failures.append("CORS_ORIGINS must be set to explicit origins")
    elif cors == "*" or any(p.strip() == "*" for p in cors.split(",")):
        failures.append("CORS_ORIGINS must not include '*' when credentials are enabled")

    disable_rl = (os.getenv("HIREASIAN_DISABLE_RATE_LIMIT") or "").strip().lower()
    if disable_rl in {"1", "true", "yes", "on"}:
        failures.append("HIREASIAN_DISABLE_RATE_LIMIT must not be enabled")

    if failures:
        print("production_guard: FAIL", file=sys.stderr)
        for f in failures:
            print(f"  - {f}", file=sys.stderr)
        if exit_on_failure:
            sys.exit(1)
    else:
        print(f"production_guard: ok (env={env_name()})")
    return failures
