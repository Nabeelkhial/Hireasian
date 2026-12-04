"""Central env-backed settings for candidate API (beta → production)."""

from __future__ import annotations

import os


def env_name() -> str:
    return (os.getenv("HIREASIAN_ENV") or os.getenv("ENV") or "development").strip().lower()


def is_production() -> bool:
    return env_name() in {"production", "prod"}


def _truthy(raw: str | None, *, default: bool) -> bool:
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def require_email_verification() -> bool:
    """Beta production default: False — register/login mint tokens without SMTP.

    Set REQUIRE_EMAIL_VERIFICATION=1 after SMTP is wired; schema already has
    ``candidates.email_verified_at``.
    """
    return _truthy(os.getenv("REQUIRE_EMAIL_VERIFICATION"), default=False)


# Passwords that must never authenticate in production (lab/docs shortcuts).
KNOWN_DEV_BYPASS_PASSWORDS = frozenset({"hireasian-dev-pass"})


def jwt_secret_raw() -> str:
    return (
        os.getenv("HIREASIAN_JWT_SECRET")
        or os.getenv("SUPABASE_JWT_SECRET")
        or os.getenv("JWT_SECRET")
        or ""
    ).strip()


KNOWN_DEFAULT_JWT_SECRETS = frozenset(
    {
        "hireasian-dev-secret-change-me-32b",
        "hireasian-dev-secret",
        "dev",
        "changeme",
        "secret",
    }
)
