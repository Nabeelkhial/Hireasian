"""JWT refresh rotation, reuse detection, logout, password-reset invalidation."""

from __future__ import annotations

import os
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.db import get_session
from app.main import app
from app.models import AuthToken, Base, Candidate, RefreshSession  # noqa: F401
from app.models.ai_chat import AiConversation, AiMessage  # noqa: F401
from app.models.ai_usage import AiUsageEvent  # noqa: F401
from app.modules.account.auth_tokens import PURPOSE_PASSWORD_RESET, issue_auth_token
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
    for model in (RefreshSession, AuthToken, AiUsageEvent, AiMessage, AiConversation, Outbox, Candidate):
        try:
            for row in list(session.scalars(select(model)).all()):
                session.delete(row)
            session.commit()
        except Exception:
            session.rollback()
    session.close()


@pytest.fixture(autouse=True)
def _iso(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "1")
    _clear()
    yield
    _clear()


def _register(email: str | None = None):
    email = email or f"rf-{uuid.uuid4().hex[:10]}@example.com"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "R"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body.get("refresh_token")
    body["_email"] = email
    return body


def test_valid_refresh_rotates():
    auth = _register()
    old = auth["refresh_token"]
    r = client.post("/api/v1/auth/refresh", json={"refresh_token": old})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["access_token"]
    assert body["refresh_token"]
    assert body["refresh_token"] != old
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200


def test_reuse_of_rotated_refresh_revokes_family():
    import time

    from app.modules.account.refresh import REFRESH_REUSE_GRACE_SECONDS

    auth = _register()
    old = auth["refresh_token"]
    first = client.post("/api/v1/auth/refresh", json={"refresh_token": old})
    assert first.status_code == 200
    new = first.json()["refresh_token"]
    # Inside grace: reject old token but do not kill the replacement (concurrent-safe).
    immediate = client.post("/api/v1/auth/refresh", json={"refresh_token": old})
    assert immediate.status_code == 401
    still = client.post("/api/v1/auth/refresh", json={"refresh_token": new})
    assert still.status_code == 200
    newer = still.json()["refresh_token"]
    # Outside grace: reuse of an older rotated token revokes the family.
    time.sleep(REFRESH_REUSE_GRACE_SECONDS + 0.3)
    reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": old})
    assert reuse.status_code == 401
    assert "reuse" in reuse.json()["detail"].lower()
    again = client.post("/api/v1/auth/refresh", json={"refresh_token": newer})
    assert again.status_code == 401


def test_logout_then_refresh_fails():
    auth = _register()
    rt = auth["refresh_token"]
    out = client.post("/api/v1/auth/logout", json={"refresh_token": rt})
    assert out.status_code == 200
    assert out.json()["refresh_revoked"] is True
    bad = client.post("/api/v1/auth/refresh", json={"refresh_token": rt})
    assert bad.status_code == 401


def test_password_reset_invalidates_refresh():
    auth = _register()
    email = auth["_email"]
    rt = auth["refresh_token"]
    session = TestingSession()
    cand = session.scalar(select(Candidate).where(Candidate.email == email))
    raw = issue_auth_token(session, candidate_id=cand.id, purpose=PURPOSE_PASSWORD_RESET)
    session.commit()
    session.close()
    conf = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": raw, "new_password": "password2xx"},
    )
    assert conf.status_code == 200
    bad = client.post("/api/v1/auth/refresh", json={"refresh_token": rt})
    assert bad.status_code == 401


def test_cross_account_refresh_misuse():
    a = _register()
    b = _register()
    # A's refresh cannot mint B's identity — rotation returns A's candidate
    r = client.post("/api/v1/auth/refresh", json={"refresh_token": a["refresh_token"]})
    assert r.status_code == 200
    assert r.json()["candidate"]["email"] == a["_email"]
    assert r.json()["candidate"]["email"] != b["_email"]


def test_logout_all():
    auth = _register()
    h = {"Authorization": f"Bearer {auth['access_token']}"}
    # second session
    login = client.post(
        "/api/v1/auth/login",
        json={"email": auth["_email"], "password": "password1"},
    )
    assert login.status_code == 200
    rt2 = login.json()["refresh_token"]
    all_out = client.post("/api/v1/auth/logout/all", headers=h)
    assert all_out.status_code == 200
    assert all_out.json()["sessions_revoked"] >= 1
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": auth["refresh_token"]}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": rt2}).status_code == 401
