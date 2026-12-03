"""SEC-03: reject HTML/script markup in candidate profile fields."""

from __future__ import annotations

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, Swipe  # noqa: F401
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


def _clean():
    session = TestingSession()
    for model in (Outbox, Application, Swipe, Candidate):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def test_register_rejects_script_in_first_name():
    app.dependency_overrides[get_session] = override_get_session
    _clean()
    r = client.post(
        "/api/v1/auth/register",
        json={
            "email": "sec03.reg@example.com",
            "password": "password1",
            "first": "<script>alert(1)</script>",
            "last": "Safe",
        },
    )
    assert r.status_code == 422
    assert "plain text" in r.text.lower() or "html" in r.text.lower()


def test_patch_rejects_script_keeps_unicode_name():
    app.dependency_overrides[get_session] = override_get_session
    _clean()
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "sec03.patch@example.com", "password": "password1", "first": "Sofía", "last": "Reyes"},
    )
    assert reg.status_code == 200, reg.text
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ok = client.patch("/api/v1/auth/me", headers=headers, json={"first": "Sofía"})
    assert ok.status_code == 200
    assert ok.json()["first"] == "Sofía"

    bad = client.patch(
        "/api/v1/auth/me",
        headers=headers,
        json={"first": "<script>alert(1)</script>"},
    )
    assert bad.status_code == 422

    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.json()["first"] == "Sofía"
