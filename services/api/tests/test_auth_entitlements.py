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


def _clear():
    session = TestingSession()
    for model in (Outbox, Application, Candidate, Job, Swipe):
        for row in session.scalars(select(model)).all():
            session.delete(row)
    session.commit()
    session.close()


def test_register_login_me():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    r = client.post(
        "/api/v1/auth/register",
        json={"email": "aisha@example.com", "password": "password1", "first": "Aisha"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["candidate"]["email"] == "aisha@example.com"
    assert body["candidate"]["can_prepare"] is False
    token = body["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["first"] == "Aisha"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "aisha@example.com", "password": "password1"},
    )
    assert login.status_code == 200
    assert login.json()["candidate"]["id"] == body["candidate"]["id"]


def test_activate_plan_and_cap():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "plan@example.com", "password": "password1"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ent = client.get("/api/v1/entitlements", headers=headers)
    assert ent.status_code == 200
    assert ent.json()["data"]["can_prepare"] is False
    assert ent.json()["data"]["billing_source"] == "none"

    act = client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)
    assert act.status_code == 200
    data = act.json()["data"]
    assert data["plan"] == "yearly"
    assert data["applications_daily_cap"] == 10
    # Plan alone is not enough — resume must be ready
    assert data["resume_ready"] is False
    assert data["can_prepare"] is False

    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Engineer",
            "experience": [
                {"title": "Engineer", "company": "Acme", "dates": "2020", "bullets": ["Shipped"]}
            ],
            "skills": ["Python"],
            "education": [],
            "projects": [],
        },
    )
    ready = client.get("/api/v1/entitlements", headers=headers)
    assert ready.status_code == 200
    assert ready.json()["data"]["resume_ready"] is True
    assert ready.json()["data"]["can_prepare"] is True

    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.json()["can_prepare"] is True
    assert me.json()["resume_ready"] is True

    diamond = client.post("/api/v1/entitlements/plan", json={"plan": "diamond"}, headers=headers)
    assert diamond.json()["data"]["applications_daily_cap"] == 50
    assert diamond.json()["data"]["can_prepare"] is True


def test_qa_entitlements_blocked_in_production(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    monkeypatch.delenv("HIREASIAN_ALLOW_QA_ENTITLEMENTS", raising=False)
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "prod-ent@example.com", "password": "password1"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    blocked = client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)
    assert blocked.status_code == 403
    detail = blocked.json()["detail"]
    assert detail["code"] == "store_billing_required"

    monkeypatch.setenv("HIREASIAN_ALLOW_QA_ENTITLEMENTS", "1")
    allowed = client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)
    assert allowed.status_code == 200
    assert allowed.json()["data"]["plan"] == "yearly"
