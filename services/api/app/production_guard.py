"""Refuse to boot production with placeholder secrets or unsafe CORS."""

from __future__ import annotations

import os
import re
import sys
from urllib.parse import urlsplit

from app.settings import (
    KNOWN_DEFAULT_JWT_SECRETS,
    env_name,
    is_production,
    jwt_secret_raw,
)


_PLACEHOLDER = re.compile(r"dev|change|test|example|password|local|default|hireasian", re.I)


def _weak(value: str, min_len: int = 32) -> bool:
    """Placeholder-looking or short: real secrets are long random strings."""
    return len(value) < min_len or bool(_PLACEHOLDER.search(value))


def validate_production_config(*, exit_on_failure: bool = True) -> list[str]:
    """Return failure messages. When ``exit_on_failure`` and production, sys.exit(1)."""
    if not is_production():
        return []

    failures: list[str] = []

    secret = jwt_secret_raw()
    if not secret:
        failures.append("HIREASIAN_JWT_SECRET (or SUPABASE_JWT_SECRET / JWT_SECRET) is unset")
    elif secret.lower() in {s.lower() for s in KNOWN_DEFAULT_JWT_SECRETS} or _weak(secret):
        failures.append("JWT signing secret is a development default or shorter than 32 chars")

    for name in ("HIREASIAN_OPS_TOKEN", "HIREASIAN_WEBHOOK_SECRET", "APPLICATION_CONFIRM_WEBHOOK_SECRET"):
        value = (os.getenv(name) or "").strip()
        if value and _weak(value):
            failures.append(f"{name} looks like a placeholder or is shorter than 32 chars")
    ts_on = (os.getenv("TYPESENSE_ENABLED") or "").strip().lower() in {"1", "true", "yes", "on"}
    if ts_on and _weak((os.getenv("TYPESENSE_API_KEY") or "").strip(), 24):
        failures.append("TYPESENSE_API_KEY looks like a placeholder or is shorter than 24 chars")

    db = (os.getenv("DATABASE_URL") or "").strip()
    if not db:
        failures.append("DATABASE_URL is unset")
    elif "://" in db and not db.startswith("sqlite"):
        pw = urlsplit(db).password or ""
        if _weak(pw, 16):
            failures.append("DATABASE_URL password looks like a placeholder or is shorter than 16 chars")

    cors = (os.getenv("CORS_ORIGINS") or "").strip()
    if not cors:
        failures.append("CORS_ORIGINS must be set to explicit origins")
    elif cors == "*" or any(p.strip() == "*" for p in cors.split(",")):
        failures.append("CORS_ORIGINS must not include '*' when credentials are enabled")
    else:
        bad = [o for o in (p.strip() for p in cors.split(",")) if o and (
            not o.startswith("https://") or re.search(r"localhost|127\.0\.0\.1|10\.0\.2\.2", o))]
        if bad:
            failures.append(f"CORS_ORIGINS must be https production hosts, not {', '.join(bad)}")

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
