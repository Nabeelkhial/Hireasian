"""Candidate auth security: rate limits, password reset, email verification (no real email)."""

from __future__ import annotations

import os
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("TYPESENSE_ENABLED", "0")
# Suite default disables limits; individual tests re-enable when needed
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.db import get_session
from app.main import app
from app.models import AuthToken, Base, Candidate  # noqa: F401
from app.models.ai_chat import AiConversation, AiMessage  # noqa: F401
from app.models.ai_usage import AiUsageEvent  # noqa: F401
from app.modules.account.auth_tokens import (
    PURPOSE_EMAIL_VERIFY,
    PURPOSE_PASSWORD_RESET,
    issue_auth_token,
)
from app.modules.rate_limit import reset_rate_limits
from app.platform.outbox import Outbox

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
    for model in (AuthToken, AiUsageEvent, AiMessage, AiConversation, Outbox, Candidate):
        try:
            for row in list(session.scalars(select(model)).all()):
                session.delete(row)
            session.commit()
        except Exception:
            session.rollback()
    session.close()
    reset_rate_limits()


@pytest.fixture(autouse=True)
def _clean(monkeypatch):
    # Re-bind override each test — other modules also mutate app.dependency_overrides
    app.dependency_overrides[get_session] = override_get_session
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "1")
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    _clear()
    yield
    _clear()


def _register(email: str | None = None, password: str = "password1") -> dict[str, Any]:
    email = email or f"sec-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "first": "Sec"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    body["_email"] = email
    return body


def test_password_reset_request_honest_blocked_delivery():
    auth = _register()
    r = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": auth["_email"]},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["ok"] is True
    assert "token" not in body
    assert body["email_delivery"]["status"] == "blocked"
    assert "RESEND_API_KEY" in (body["email_delivery"].get("detail") or "")


def test_password_reset_request_unknown_email_no_leak():
    r = client.post(
        "/api/v1/auth/password-reset/request",
        json={"email": "nobody@example.com"},
    )
    assert r.status_code == 200
    assert r.json()["ok"] is True
    # Same answer as for a real account: nothing reveals whether the email is registered.
    assert r.json()["email_delivery"]["status"] == "blocked"


def test_password_reset_confirm_updates_password():
    auth = _register(password="password1")
    email = auth["_email"]
    session = TestingSession()
    cand = session.scalar(select(Candidate).where(Candidate.email == email))
    assert cand is not None
    raw = issue_auth_token(session, candidate_id=cand.id, purpose=PURPOSE_PASSWORD_RESET)
    session.commit()
    session.close()

    bad = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": "not-a-real-token-value-xxxxxx", "new_password": "password2"},
    )
    assert bad.status_code == 400

    ok = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw, "new_password": "password2xx"},
    )
    assert ok.status_code == 200, ok.text

    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "password1"},
        ).status_code
        == 401
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "password2xx"},
    )
    assert login.status_code == 200, login.text
    assert login.json()["candidate"]["email_verified"] is False
    reuse = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw, "new_password": "password3xx"},
    )
    assert reuse.status_code == 400
    assert auth["access_token"]


def test_email_verification_flow():
    auth = _register()
    email = auth["_email"]
    h = {"Authorization": f"Bearer {auth['access_token']}"}
    assert auth["candidate"]["email_verified"] is False

    req = client.post("/api/v1/auth/email-verification/request", headers=h)
    assert req.status_code == 200, req.text
    assert req.json()["email_delivery"]["status"] == "blocked"
    assert "token" not in req.json()

    session = TestingSession()
    cand = session.scalar(select(Candidate).where(Candidate.email == email))
    assert cand is not None
    raw = issue_auth_token(session, candidate_id=cand.id, purpose=PURPOSE_EMAIL_VERIFY)
    session.commit()
    session.close()

    conf = client.post(
        "/api/v1/auth/email-verification/confirm",
        json={"token": raw},
    )
    assert conf.status_code == 200, conf.text
    assert conf.json()["email_verified"] is True

    me = client.get("/api/v1/auth/me", headers=h)
    assert me.status_code == 200
    assert me.json()["email_verified"] is True


def test_candidate_login_rate_limit_when_enabled(monkeypatch):
    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "0")
    reset_rate_limits()
    auth = _register(password="password1")
    email = auth["_email"]
    codes = []
    for _ in range(21):
        r = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "wrong-password"},
        )
        codes.append(r.status_code)
    assert 429 in codes, codes
    assert codes.count(401) >= 1
