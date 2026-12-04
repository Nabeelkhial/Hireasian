#!/usr/bin/env python3
"""Fail when production env uses known-default secrets.

Lab/Compose defaults are fine outside production. Exit 0 when safe.
"""

from __future__ import annotations

import os
import sys

DEFAULTS = {
    "HIREASIAN_OPS_TOKEN": {
        "test-ops-token",
        "ops-dev-token",
        "changeme",
        "dev",
        "hireasian-ops-dev-token-change-me",
    },
    "APPLICATION_CONFIRM_WEBHOOK_SECRET": {"dev", "changeme", "webhook-dev"},
    "HIREASIAN_WEBHOOK_SECRET": {"hireasian-dev-webhook", "dev", "changeme"},
}

JWT_DEFAULTS = {
    "hireasian-dev-secret-change-me-32b",
    "hireasian-dev-secret",
    "dev",
    "changeme",
    "secret",
}


def main() -> int:
    env = (
        os.getenv("HIREASIAN_ENV") or os.getenv("ENV") or "development"
    ).strip().lower()
    if env not in {"production", "prod"}:
        print(f"config_lint: skip (env={env})")
        return 0

    failures: list[str] = []
    for key, bad in DEFAULTS.items():
        val = (os.getenv(key) or "").strip()
        if not val:
            failures.append(f"{key} is unset in production")
        elif val.lower() in {b.lower() for b in bad}:
            failures.append(f"{key} uses a known default value")

    jwt = (
        os.getenv("HIREASIAN_JWT_SECRET")
        or os.getenv("SUPABASE_JWT_SECRET")
        or os.getenv("JWT_SECRET")
        or ""
    ).strip()
    if not jwt:
        failures.append("HIREASIAN_JWT_SECRET (or SUPABASE_JWT_SECRET / JWT_SECRET) is unset")
    elif jwt.lower() in JWT_DEFAULTS:
        failures.append("JWT signing secret is a known development default")

    if not (os.getenv("DATABASE_URL") or "").strip():
        failures.append("DATABASE_URL is unset in production")

    disable_rl = (os.getenv("HIREASIAN_DISABLE_RATE_LIMIT") or "").strip().lower()
    if disable_rl in {"1", "true", "yes", "on"}:
        failures.append("HIREASIAN_DISABLE_RATE_LIMIT must not be enabled in production")

    cors = (os.getenv("CORS_ORIGINS") or "").strip()
    if not cors:
        failures.append("CORS_ORIGINS must be set to explicit origins in production")
    elif cors == "*" or any(p.strip() == "*" for p in cors.split(",")):
        failures.append("CORS_ORIGINS must not include '*' in production")

    if failures:
        print("config_lint: FAIL")
        for f in failures:
            print(f"  - {f}")
        return 1
    print("config_lint: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
