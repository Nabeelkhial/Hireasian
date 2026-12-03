import uuid
from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, JobReport, Swipe  # noqa: F401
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
    for model in (Outbox, JobReport, Application, Swipe, Candidate, Job):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def _auth(email: str = "gap@example.com") -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Gap"},
    )
    if reg.status_code == 409:
        reg = client.post("/api/v1/auth/login", json={"email": email, "password": "password1"})
    return {"Authorization": f"Bearer {reg.json()['access_token']}"}


def _job(**kwargs) -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id=str(uuid.uuid4())[:8],
            title=kwargs.get("title", "Engineer"),
            company_name=kwargs.get("company", "Acme"),
            location="SG",
            apply_url="https://example.com",
            description_text="python",
            is_active=kwargs.get("is_active", True),
            content_hash="c" * 64,
            raw={},
            fetched_at=datetime.now(timezone.utc),
        )
    )
    session.commit()
    session.close()
    return jid


def test_swipe_undo():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    headers = {"X-Device-Id": "undo-device"}
    r = client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid), "decision": "interested"},
        headers=headers,
    )
    assert r.status_code == 200
    undo = client.delete(f"/api/v1/swipes/{jid}", headers=headers)
    assert undo.status_code == 200
    assert undo.json()["undone"] is True
    again = client.delete(f"/api/v1/swipes/{jid}", headers=headers)
    assert again.json()["undone"] is False


def test_job_closed_and_report():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    open_id = _job(title="Open")
    closed_id = _job(title="Closed", is_active=False)
    closed = client.get(f"/api/v1/jobs/{closed_id}")
    assert closed.status_code == 410
    detail = closed.json()["detail"]
    assert detail["code"] == "job_closed"
    assert any(s["id"] == str(open_id) for s in detail["similar"])

    headers = _auth("report@example.com")
    rep = client.post(
        f"/api/v1/jobs/{open_id}/report",
        headers=headers,
        json={"reason": "scam", "detail": "asks for fees"},
    )
    assert rep.status_code == 200
    assert rep.json()["reason"] == "scam"


def test_soft_delete_and_export():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("delete@example.com")
    exp = client.get("/api/v1/auth/me/export", headers=headers)
    assert exp.status_code == 200
    assert exp.json()["candidate"]["email"] == "delete@example.com"

    bad = client.post("/api/v1/auth/me/delete", headers=headers, json={"confirm": "no"})
    assert bad.status_code == 422

    ok = client.post("/api/v1/auth/me/delete", headers=headers, json={"confirm": "DELETE"})
    assert ok.status_code == 200
    assert "30 days" in ok.json()["message"]

    blocked = client.get("/api/v1/auth/me", headers=headers)
    assert blocked.status_code == 401

    revived = client.post(
        "/api/v1/auth/login",
        json={"email": "delete@example.com", "password": "password1"},
    )
    assert revived.status_code == 200
    me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {revived.json()['access_token']}"},
    )
    assert me.status_code == 200


def test_purge_due_accounts():
    from datetime import timedelta

    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("purge@example.com")
    client.post("/api/v1/auth/me/delete", headers=headers, json={"confirm": "DELETE"})

    session = TestingSession()
    row = session.scalars(select(Candidate).where(Candidate.email == "purge@example.com")).one()
    row.deletion_purge_at = datetime.now(timezone.utc) - timedelta(days=1)
    session.commit()
    session.close()

    import os

    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    r = client.post(
        "/api/v1/ops/accounts/purge-due",
        headers={"X-Ops-Token": "test-ops-token"},
    )
    assert r.status_code == 200
    assert r.json()["purged"] == 1

    session = TestingSession()
    left = session.scalars(select(Candidate).where(Candidate.email == "purge@example.com")).first()
    session.close()
    assert left is None


def test_email_confirm_webhook():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    headers = _auth("emailproof@example.com")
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

    denied = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id},
        headers={"X-Webhook-Secret": "wrong"},
    )
    assert denied.status_code == 401

    confirmed = client.post(
        "/api/v1/webhooks/email/application-confirmed",
        json={"application_id": app_id, "proof": "email"},
        headers={"X-Webhook-Secret": "hireasian-dev-webhook"},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "applied"
