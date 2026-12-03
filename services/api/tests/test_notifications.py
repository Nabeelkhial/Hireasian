"""Phase 15 — candidate notification inbox."""

from __future__ import annotations

import os
import uuid

import pytest

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate  # noqa: F401
from app.models.notification import Notification, NotificationPreference  # noqa: F401
from app.modules.notifications.in_app import emit_in_app_notification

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


@pytest.fixture(autouse=True)
def _bind_db():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    yield
    _clear()


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _register(email: str | None = None) -> tuple[str, str]:
    email = email or f"notif-{uuid.uuid4().hex[:8]}@example.com"
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "N"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    return body["access_token"], body["candidate"]["id"]


def test_notification_ownership_mark_read_preferences_idempotency():
    tok_a, cid_a = _register()
    tok_b, _ = _register()
    ha = {"Authorization": f"Bearer {tok_a}"}
    hb = {"Authorization": f"Bearer {tok_b}"}

    session = TestingSession()
    emit_in_app_notification(
        session,
        candidate_id=uuid.UUID(cid_a),
        kind="test",
        title="Hello",
        body="World",
        idempotency_key="idem-1",
    )
    emit_in_app_notification(
        session,
        candidate_id=uuid.UUID(cid_a),
        kind="test",
        title="Dup",
        body="Should not insert",
        idempotency_key="idem-1",
    )
    session.commit()
    from sqlalchemy import func

    assert (
        session.scalar(
            select(func.count()).where(Notification.candidate_id == uuid.UUID(cid_a))
        )
        == 1
    )
    session.close()

    listed = client.get("/api/v1/notifications", headers=ha)
    assert listed.status_code == 200
    items = listed.json()["data"]
    assert len(items) == 1
    nid = items[0]["id"]

    assert client.get("/api/v1/notifications/unread-count", headers=ha).json()["data"]["unread_count"] == 1
    other = client.post(f"/api/v1/notifications/{nid}/read", headers=hb)
    assert other.status_code == 404

    read = client.post(f"/api/v1/notifications/{nid}/read", headers=ha)
    assert read.status_code == 200
    assert read.json()["data"]["read_at"] is not None
    assert client.get("/api/v1/notifications/unread-count", headers=ha).json()["data"]["unread_count"] == 0

    session = TestingSession()
    emit_in_app_notification(
        session,
        candidate_id=uuid.UUID(cid_a),
        kind="test",
        title="Second",
        body="Unread",
        idempotency_key="idem-2",
    )
    session.commit()
    session.close()

    all_read = client.post("/api/v1/notifications/read-all", headers=ha)
    assert all_read.status_code == 200
    assert all_read.json()["data"]["marked"] >= 1
    assert client.get("/api/v1/notifications/unread-count", headers=ha).json()["data"]["unread_count"] == 0

    prefs = client.put(
        "/api/v1/notifications/preferences",
        headers=ha,
        json={"push_enabled": True, "in_app_enabled": False},
    )
    assert prefs.status_code == 200
    assert prefs.json()["data"]["push_enabled"] is True
    assert prefs.json()["data"]["in_app_enabled"] is False
    assert "not sent" in (prefs.json().get("note") or "").lower()

    session = TestingSession()
    row = emit_in_app_notification(
        session,
        candidate_id=uuid.UUID(cid_a),
        kind="test",
        title="Blocked",
        body="In-app off",
        idempotency_key="idem-3",
    )
    session.commit()
    assert row is None
    session.close()

    getp = client.get("/api/v1/notifications/preferences", headers=ha)
    assert getp.status_code == 200
    assert getp.json()["data"]["in_app_enabled"] is False

