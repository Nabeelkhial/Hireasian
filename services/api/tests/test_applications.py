import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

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


def _clear():
    session = TestingSession()
    for model in (Outbox, Application, Candidate, Job, Swipe):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def _job() -> uuid.UUID:
    from datetime import datetime, timezone

    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id="app-1",
            title="Platform Engineer",
            company_name="Nova",
            location="Tokyo",
            apply_url="https://example.com/apply",
            description_text=None,
            is_active=True,
            content_hash="e" * 64,
            raw={},
            fetched_at=datetime.now(timezone.utc),
        )
    )
    session.commit()
    session.close()
    return jid


def _authed_headers(*, plan: str = "yearly", email: str = "app@example.com") -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "App"},
    )
    if reg.status_code == 409:
        reg = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": "password1"},
        )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    if plan:
        client.post("/api/v1/entitlements/plan", json={"plan": plan}, headers=headers)
    # Mandatory ready resume for prepare
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Engineer",
            "experience": [
                {"title": "Engineer", "company": "Acme", "dates": "2020", "bullets": ["Shipped APIs"]}
            ],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    return headers


def test_create_application_requires_auth():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    r = client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "quick"},
        headers={"X-Device-Id": "anon"},
    )
    assert r.status_code == 401


def test_create_application():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    headers = _authed_headers(email="create@example.com")
    r = client.post(
        "/api/v1/applications",
        json={
            "job_id": str(jid),
            "mode": "quick",
            "answers": {
                "notice": "2 weeks",
                "work_auth": "Yes",
                "motivation": "Strong platform fit",
            },
        },
        headers=headers,
    )
    assert r.status_code == 200, r.text
    body = r.json()["data"]
    assert body["job_id"] == str(jid)
    assert body["mode"] == "quick"
    assert body["status"] == "awaiting_approval"
    assert body["submission_channel"] == "assisted"
    assert "created_at" in body
    assert body["answers"]["notice"] == "2 weeks"
    assert body["package"]["cover_letter"]
    assert "Nova" in body["package"]["resume_headline"]
    assert any(a["label"] == "Notice period" for a in body["package"]["answers"])

    detail = client.get(f"/api/v1/applications/{body['id']}", headers=headers)
    assert detail.status_code == 200
    d = detail.json()["data"]
    assert d["job"]["company_name"] == "Nova"
    assert d["package"]["cover_letter"]


def test_create_application_idempotent():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    headers = _authed_headers(email="idem@example.com")
    r1 = client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "quick"},
        headers=headers,
    )
    r2 = client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "full"},
        headers=headers,
    )
    assert r1.json()["data"]["id"] == r2.json()["data"]["id"]
    assert r2.json()["data"]["mode"] == "quick"


def test_list_applications():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    headers = _authed_headers(email="list@example.com")
    client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "full"},
        headers=headers,
    )
    r = client.get("/api/v1/applications", headers=headers)
    assert r.status_code == 200
    payload = r.json()
    assert payload["meta"]["count"] == 1
    item = payload["data"][0]
    assert item["job"]["title"] == "Platform Engineer"
    assert item["job"]["company_name"] == "Nova"
    assert item["job"]["location"] == "Tokyo"


def test_applied_requires_confirmed():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    headers = _authed_headers(email="applied@example.com")
    created = client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "quick"},
        headers=headers,
    )
    app_id = created.json()["data"]["id"]

    denied = client.patch(
        f"/api/v1/applications/{app_id}",
        json={"status": "applied"},
        headers=headers,
    )
    assert denied.status_code == 422

    ok = client.patch(
        f"/api/v1/applications/{app_id}",
        json={"status": "applied", "confirmed": True},
        headers=headers,
    )
    assert ok.status_code == 200
    assert ok.json()["data"]["status"] == "applied"


def test_prepare_requires_plan():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _job()
    # Register with resume but no plan
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "truly-noplan@example.com", "password": "password1"},
    )
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Builder",
            "experience": [
                {"title": "Eng", "company": "Y", "dates": "2020", "bullets": ["Built"]}
            ],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    r = client.post(
        "/api/v1/applications",
        json={"job_id": str(jid), "mode": "quick"},
        headers=headers,
    )
    assert r.status_code == 402
