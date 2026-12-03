"""Confirmation nudges for submitted_unconfirmed — never auto-Applied."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, Notification  # noqa: F401
from app.modules.applications.confirmation_nudge import nudge_unconfirmed_applications
from app.platform.outbox import Outbox  # noqa: F401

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
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def test_nudge_after_seven_days_idempotent_and_not_applied():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "nudge@example.com", "password": "password1", "first": "Nudge"},
    )
    assert reg.status_code == 200, reg.text
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)

    session = TestingSession()
    cand = session.scalars(select(Candidate)).first()
    assert cand is not None
    job = Job(
        id=uuid.uuid4(),
        source="test",
        external_id=f"nudge-{uuid.uuid4().hex[:8]}",
        title="Nudge Role",
        company_name="Nudge Co",
        location="Singapore",
        apply_url="https://example.com/apply",
        is_active=True,
        content_hash=f"hash-{uuid.uuid4().hex}",
    )
    session.add(job)
    session.flush()
    old = datetime.now(timezone.utc) - timedelta(days=8)
    app_row = Application(
        id=uuid.uuid4(),
        device_id=cand.auth_sub,
        job_id=job.id,
        mode="assisted",
        status="submitted_unconfirmed",
        submission_channel="assisted",
        confirmed=False,
        approved_at=old,
        answers={},
        package={},
        created_at=old,
        updated_at=old,
    )
    session.add(app_row)
    session.commit()
    cand_id = cand.id
    device = cand.auth_sub
    app_id = app_row.id
    session.close()

    session = TestingSession()
    first = nudge_unconfirmed_applications(session, candidate_id=cand_id, device_id=device)
    assert first["nudged"] == 1
    notes = session.scalars(select(Notification).where(Notification.candidate_id == cand_id)).all()
    assert len(notes) == 1
    assert notes[0].kind == "application_confirm_nudge"
    session.close()

    session = TestingSession()
    second = nudge_unconfirmed_applications(session, candidate_id=cand_id, device_id=device)
    assert second["nudged"] == 1
    notes = session.scalars(select(Notification).where(Notification.candidate_id == cand_id)).all()
    assert len(notes) == 1
    app_check = session.get(Application, app_id)
    assert app_check is not None
    assert app_check.status == "submitted_unconfirmed"
    assert app_check.confirmed is False
    session.close()

    listed = client.get("/api/v1/applications", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["meta"]["submitted_unconfirmed_count"] == 1


def test_confirmation_nudge_never_calls_email():
    """Nudge path is in-app only — must not invoke send_email."""
    from unittest.mock import patch

    with patch("app.modules.email.service.send_email") as send_email:
        test_nudge_after_seven_days_idempotent_and_not_applied()
        send_email.assert_not_called()
