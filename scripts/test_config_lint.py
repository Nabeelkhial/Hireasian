"""Unit checks for production config_lint (stdlib only)."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "config_lint.py"


def _run(env: dict[str, str]) -> subprocess.CompletedProcess[str]:
    merged = {**os.environ, **env}
    # Drop noise keys that would affect the child unpredictably
    for k in (
        "HIREASIAN_ENV",
        "ENV",
        "HIREASIAN_OPS_TOKEN",
        "JWT_SECRET",
        "HIREASIAN_JWT_SECRET",
        "SUPABASE_JWT_SECRET",
        "DATABASE_URL",
        "APPLICATION_CONFIRM_WEBHOOK_SECRET",
        "HIREASIAN_WEBHOOK_SECRET",
        "HIREASIAN_DISABLE_RATE_LIMIT",
        "CORS_ORIGINS",
    ):
        merged.pop(k, None)
    merged.update(env)
    return subprocess.run(
        [sys.executable, str(SCRIPT)],
        env=merged,
        capture_output=True,
        text=True,
        check=False,
    )


def test_non_prod_skips():
    r = _run({"HIREASIAN_ENV": "development"})
    assert r.returncode == 0
    assert "skip" in r.stdout


def test_prod_rejects_rate_limit_disable():
    r = _run(
        {
            "HIREASIAN_ENV": "production",
            "HIREASIAN_OPS_TOKEN": "prod-ops-token-unique-9f3a",
            "HIREASIAN_JWT_SECRET": "prod-jwt-secret-unique-9f3a-long",
            "DATABASE_URL": "postgresql+psycopg://u:p@db/hireasian",
            "APPLICATION_CONFIRM_WEBHOOK_SECRET": "prod-webhook-unique-9f3a",
            "HIREASIAN_WEBHOOK_SECRET": "prod-app-webhook-unique-9f3a",
            "CORS_ORIGINS": "https://app.hireasian.example",
            "HIREASIAN_DISABLE_RATE_LIMIT": "1",
        }
    )
    assert r.returncode == 1
    assert "HIREASIAN_DISABLE_RATE_LIMIT" in r.stdout


def test_prod_rejects_wildcard_cors():
    r = _run(
        {
            "HIREASIAN_ENV": "production",
            "HIREASIAN_OPS_TOKEN": "prod-ops-token-unique-9f3a",
            "HIREASIAN_JWT_SECRET": "prod-jwt-secret-unique-9f3a-long",
            "DATABASE_URL": "postgresql+psycopg://u:p@db/hireasian",
            "APPLICATION_CONFIRM_WEBHOOK_SECRET": "prod-webhook-unique-9f3a",
            "HIREASIAN_WEBHOOK_SECRET": "prod-app-webhook-unique-9f3a",
            "CORS_ORIGINS": "*",
        }
    )
    assert r.returncode == 1
    assert "CORS_ORIGINS" in r.stdout


def test_prod_ok_with_explicit_origins():
    r = _run(
        {
            "HIREASIAN_ENV": "production",
            "HIREASIAN_OPS_TOKEN": "prod-ops-token-unique-9f3a",
            "HIREASIAN_JWT_SECRET": "prod-jwt-secret-unique-9f3a-long",
            "DATABASE_URL": "postgresql+psycopg://u:p@db/hireasian",
            "APPLICATION_CONFIRM_WEBHOOK_SECRET": "prod-webhook-unique-9f3a",
            "HIREASIAN_WEBHOOK_SECRET": "prod-app-webhook-unique-9f3a",
            "CORS_ORIGINS": "https://app.hireasian.example,https://www.hireasian.example",
        }
    )
    assert r.returncode == 0, r.stdout
    assert "ok" in r.stdout


if __name__ == "__main__":
    tests = [
        test_non_prod_skips,
        test_prod_rejects_rate_limit_disable,
        test_prod_rejects_wildcard_cors,
        test_prod_ok_with_explicit_origins,
    ]
    failed = 0
    for fn in tests:
        try:
            fn()
            print(f"PASS {fn.__name__}")
        except AssertionError as exc:
            failed += 1
            print(f"FAIL {fn.__name__}: {exc}")
    raise SystemExit(failed)
