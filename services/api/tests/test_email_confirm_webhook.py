"""Applied email-confirm webhook integrity (secret, status gate, owner, idempotency)."""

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

from datetime import datetime, timezone

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job  # noqa: F401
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
    for model in (Outbox, Application, Candidate, Job):
        try:
            for row in list(session.scalars(select(model)).all()):
                session.delete(row)
            session.commit()
        except Exception:
            session.rollback()
    session.close()


@pytest.fixture(autouse=True)
def _clean(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "1")
    monkeypatch.setenv("HIREASIAN_WEBHOOK_SECRET", "hireasian-dev-webhook")
    monkeypatch.delenv("HIREASIAN_ENV", raising=False)
    _clear()
    yield
    _clear()


def _auth(email: str = "confirm@example.com") -> dict[str, str]:
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Confirm"},
    )
    if r.status_code == 409:
        r = client.post("/api/v1/auth/login", json={"email": email, "password": "password1"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _job() -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id=str(uuid.uuid4())[:8],
            title="Engineer",
            company_name="Acme",
            location="Remote",
            apply_url="https://example.com",
            description_text="python",
            is_active=True,
            content_hash="c" * 64,
            raw={},
            fetched_at=datetime.now(timezone.utc),
        )
    )
    session.commit()
    session.close()
    return jid


def _submitted_app(headers: dict[str, str]) -> str:
    client.post("/api/v1/entitlements/plan", headers=headers, json={"plan": "yearly"})
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Eng",
            "experience": [{"title": "Eng", "company": "Y", "dates": "2020", "bullets": ["Built"]}],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    jid = _job()
    created = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"job_id": str(jid), "mode": "quick"},
    )
    assert created.status_code == 200, created.text
    app_id = created.json()["data"]["id"]
    client.patch(
        f"/api/v1/applications/{app_id}",
        headers=headers,
        json={"status": "submitted_unconfirmed"},
    )
    return app_id


def test_reject_bad_secret():
    headers = _auth()
    app_id = _submitted_app(headers)
    r = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers={"X-Webhook-Secret": "wrong"},
    )
    assert r.status_code == 401


def test_confirm_happy_path_and_idempotent_replay():
    headers = _auth()
    app_id = _submitted_app(headers)
    r1 = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id, "proof": "email"},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert r1.status_code == 200
    assert r1.json()["status"] == "applied"
    assert r1.json()["idempotent"] is False

    r2 = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id, "proof": "email"},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert r2.status_code == 200
    assert r2.json()["idempotent"] is True


def test_reject_preparing_status():
    headers = _auth("prep@example.com")
    client.post("/api/v1/entitlements/plan", headers=headers, json={"plan": "yearly"})
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Eng",
            "experience": [{"title": "Eng", "company": "Y", "dates": "2020", "bullets": ["Built"]}],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    jid = _job()
    created = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"job_id": str(jid), "mode": "quick"},
    )
    app_id = created.json()["data"]["id"]
    r = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert r.status_code == 409


def test_owner_email_mismatch_forbidden():
    headers = _auth("owner@example.com")
    app_id = _submitted_app(headers)
    # Register a different candidate used as forged owner_email
    client.post(
        "/api/v1/auth/register",
        json={"email": "other@example.com", "password": "password1", "first": "Other"},
    )
    r = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id, "owner_email": "other@example.com"},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert r.status_code == 403


def test_idempotency_key_header():
    headers = _auth("idem@example.com")
    app_id = _submitted_app(headers)
    h = {
        "X-Webhook-Secret": "hireasian-dev-webhook",
        "X-Idempotency-Key": "esp-msg-1",
    }
    r1 = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers=h,
    )
    assert r1.status_code == 200 and r1.json()["idempotent"] is False
    # Same key before status would matter — already applied path also idempotent
    r2 = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers=h,
    )
    assert r2.status_code == 200 and r2.json()["idempotent"] is True


def test_prod_rejects_default_secret(monkeypatch):
    # Build the application in lab mode first — prod blocks QA entitlements.
    headers = _auth("prodsec@example.com")
    app_id = _submitted_app(headers)
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    monkeypatch.setenv("HIREASIAN_WEBHOOK_SECRET", "hireasian-dev-webhook")
    r = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert r.status_code == 503
