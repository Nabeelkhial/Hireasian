"""Core candidate auth: register, login, wrong password, refresh, logout."""

from __future__ import annotations

import os
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.db import get_session
from app.main import app
from app.models import Base, Candidate  # noqa: F401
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
    for model in (Outbox, Candidate):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def test_register_login_wrong_password_refresh_logout():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    email = f"core-{uuid.uuid4().hex[:10]}@example.com"
    password = "password1"

    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "first": "Core"},
    )
    assert reg.status_code == 200, reg.text
    body = reg.json()
    assert body["candidate"]["email"] == email
    refresh = body["refresh_token"]
    assert refresh

    bad = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "wrong-password"},
    )
    assert bad.status_code == 401
    assert "invalid" in bad.json()["detail"].lower()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    assert login.json()["candidate"]["id"] == body["candidate"]["id"]

    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
    assert rotated.status_code == 200
    assert rotated.json()["refresh_token"] != refresh

    out = client.post("/api/v1/auth/logout", json={"refresh_token": rotated.json()["refresh_token"]})
    assert out.status_code == 200
    assert out.json()["refresh_revoked"] is True
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": rotated.json()["refresh_token"]}).status_code == 401