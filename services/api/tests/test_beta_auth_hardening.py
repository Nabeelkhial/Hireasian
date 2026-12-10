"""Beta production auth: verification flag, dev-password block, rate-limit headers."""

from __future__ import annotations

import os
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("TYPESENSE_ENABLED", "0")

from app.db import get_session
from app.main import app
from app.models import Base, Candidate  # noqa: F401
from app.modules.rate_limit import reset_rate_limits
from app.platform.outbox import Outbox
from app.production_guard import validate_production_config
from app.settings import require_email_verification

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def _clear():
    session = TestingSession()
    for model in (Outbox, Candidate):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()
    reset_rate_limits()


@pytest.fixture(autouse=True)
def _isolate(monkeypatch):
    # Re-bind every test — other suites also override get_session on the shared app.
    app.dependency_overrides[get_session] = override_get_session
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "1")
    monkeypatch.delenv("REQUIRE_EMAIL_VERIFICATION", raising=False)
    monkeypatch.delenv("HIREASIAN_ENV", raising=False)
    monkeypatch.delenv("ENV", raising=False)
    _clear()
    yield
    _clear()
    app.dependency_overrides[get_session] = override_get_session


def test_require_email_verification_defaults_false():
    assert require_email_verification() is False


def test_register_mints_tokens_when_verification_not_required(monkeypatch):
    monkeypatch.setenv("REQUIRE_EMAIL_VERIFICATION", "0")
    email = f"beta-{uuid.uuid4().hex[:10]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Beta"},
    )
    assert reg.status_code == 200, reg.text
    body = reg.json()
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["candidate"]["email_verified"] is False


def test_register_blocks_session_when_verification_required(monkeypatch):
    monkeypatch.setenv("REQUIRE_EMAIL_VERIFICATION", "1")
    email = f"verify-{uuid.uuid4().hex[:10]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Verify"},
    )
    assert reg.status_code == 403
    assert "verify" in reg.json()["detail"].lower()
    session = TestingSession()
    row = session.scalar(select(Candidate).where(Candidate.email == email))
    assert row is not None
    assert row.email_verified_at is None
    session.close()


def test_login_blocks_unverified_when_flag_on(monkeypatch):
    monkeypatch.setenv("REQUIRE_EMAIL_VERIFICATION", "0")
    email = f"later-{uuid.uuid4().hex[:10]}@example.com"
    assert (
        client.post(
            "/api/v1/auth/register",
            json={"email": email, "password": "password1"},
        ).status_code
        == 200
    )
    monkeypatch.setenv("REQUIRE_EMAIL_VERIFICATION", "1")
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "password1"},
    )
    assert login.status_code == 403


def test_dev_password_rejected_in_production(monkeypatch):
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    email = f"devpw-{uuid.uuid4().hex[:10]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "hireasian-dev-pass"},
    )
    assert reg.status_code == 400
    assert "dev bypass" in reg.json()["detail"].lower()


def test_dev_password_allowed_outside_production(monkeypatch):
    monkeypatch.setenv("HIREASIAN_ENV", "development")
    email = f"lab-{uuid.uuid4().hex[:10]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "hireasian-dev-pass"},
    )
    assert reg.status_code == 200, reg.text


def test_auth_rate_limit_returns_retry_after(monkeypatch):
    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "0")
    reset_rate_limits()
    # Exhaust register IP bucket (limit=10 / hour)
    for i in range(10):
        r = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"rl-{i}-{uuid.uuid4().hex[:6]}@example.com",
                "password": "password1",
            },
        )
        assert r.status_code == 200, r.text
    blocked = client.post(
        "/api/v1/auth/register",
        json={"email": f"rl-x-{uuid.uuid4().hex[:6]}@example.com", "password": "password1"},
    )
    assert blocked.status_code == 429
    assert blocked.headers.get("Retry-After")
    assert "too many" in blocked.json()["detail"].lower()


def test_production_guard_rejects_default_jwt(monkeypatch):
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    monkeypatch.setenv("HIREASIAN_JWT_SECRET", "hireasian-dev-secret-change-me-32b")
    monkeypatch.setenv("DATABASE_URL", "postgresql://x")
    monkeypatch.setenv("CORS_ORIGINS", "https://app.example.com")
    failures = validate_production_config(exit_on_failure=False)
    assert any("JWT" in f or "secret" in f.lower() for f in failures)


def test_production_guard_rejects_wildcard_cors(monkeypatch):
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    monkeypatch.setenv("HIREASIAN_JWT_SECRET", "a-real-long-production-secret-value-here")
    monkeypatch.setenv("DATABASE_URL", "postgresql://x")
    monkeypatch.setenv("CORS_ORIGINS", "*")
    failures = validate_production_config(exit_on_failure=False)
    assert any("CORS" in f for f in failures)


def test_ingestion_importable_without_manual_pythonpath():
    """bootstrap_path must make hireasian_ingestion importable for admin_ops."""
    from app.bootstrap_path import ensure_ingestion_on_path

    ensure_ingestion_on_path()
    import hireasian_ingestion  # noqa: F401

    assert hireasian_ingestion is not None


def test_ready_alias_exists():
    r = client.get("/api/v1/ready")
    assert r.status_code == 200
    assert r.json()["status"] in {"ready", "degraded"}


def test_production_guard_rejects_dev_secrets_and_accepts_strong(monkeypatch):
    import secrets

    strong = {
        "HIREASIAN_ENV": "production",
        "HIREASIAN_JWT_SECRET": secrets.token_urlsafe(48),
        "HIREASIAN_OPS_TOKEN": secrets.token_urlsafe(48),
        "HIREASIAN_WEBHOOK_SECRET": secrets.token_urlsafe(48),
        "TYPESENSE_ENABLED": "1",
        "TYPESENSE_API_KEY": secrets.token_urlsafe(32),
        "DATABASE_URL": f"postgresql+psycopg://app:{secrets.token_urlsafe(24)}@db.internal:5432/app",
        "CORS_ORIGINS": "https://openjobclaw.org,https://openjobclaw.org",
    }
    for k, v in strong.items():
        monkeypatch.setenv(k, v)
    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)
    assert validate_production_config(exit_on_failure=False) == []

    dev = {
        "HIREASIAN_OPS_TOKEN": "hireasian-ops-dev-token-change-me",
        "HIREASIAN_WEBHOOK_SECRET": "hireasian-dev-webhook",
        "TYPESENSE_API_KEY": "hireasian-dev-key",
        "DATABASE_URL": "postgresql+psycopg://hireasian:hireasian@postgres:5432/hireasian",
        "CORS_ORIGINS": "http://localhost:3000,https://openjobclaw.org",
    }
    for k, v in dev.items():
        monkeypatch.setenv(k, v)
    failures = " ".join(validate_production_config(exit_on_failure=False))
    for needle in ("OPS_TOKEN", "WEBHOOK_SECRET", "TYPESENSE", "DATABASE_URL password", "localhost"):
        assert needle in failures
