"""Interview Intelligence M2 — deterministic prep + STAR eval (ii-1.0.0)."""

from __future__ import annotations

import os
import uuid

os.environ["TYPESENSE_ENABLED"] = "0"
os.environ["HIREASIAN_DISABLE_RATE_LIMIT"] = "1"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Candidate, Job  # noqa: F401
from app.models.interview_intelligence import InterviewMockAnswer, InterviewMockSession  # noqa: F401
from app.modules.interview_intelligence.questions import build_questions
from app.modules.interview_intelligence.star_eval import evaluate_star_answer
from app.modules.interview_intelligence.versions import ENGINE_VERSION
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


def _cand(email: str, *, plan: bool = True) -> dict[str, str]:
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Mock", "last": "User"},
    )
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    if plan:
        act = client.post("/api/v1/entitlements/plan", json={"plan": "yearly"}, headers=headers)
        assert act.status_code == 200, act.text
    client.post(
        "/api/v1/resumes/from-template",
        headers=headers,
        json={
            "template_id": "classic",
            "summary": "Engineer at Acme",
            "experience": [
                {
                    "title": "Engineer",
                    "company": "Acme",
                    "dates": "2020",
                    "bullets": ["Shipped APIs with 15% latency drop"],
                }
            ],
            "skills": ["Python", "FastAPI"],
            "education": [],
            "projects": [],
        },
    )
    facts = [
        {"kind": "skill", "value": "Python", "confirmed": True, "source": "resume"},
        {"kind": "skill", "value": "FastAPI", "confirmed": True, "source": "resume"},
        {
            "kind": "experience",
            "value": "Engineer — Acme — Shipped APIs with 15% latency drop",
            "confirmed": True,
            "source": "resume",
        },
    ]
    put = client.put("/api/v1/resumes/facts", headers=headers, json={"facts": facts})
    assert put.status_code == 200, put.text
    return headers


def _job() -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="test",
            external_id=str(uuid.uuid4())[:12],
            title="Backend Engineer",
            company_name="Acme",
            location="Singapore",
            apply_url="https://example.com/apply",
            description_text="Build APIs with Python and FastAPI",
            skills=["Python", "FastAPI", "SQL"],
            preferred_skills=["Kubernetes"],
            is_active=True,
            content_hash=uuid.uuid4().hex + "0" * 16,
            raw={},
        )
    )
    session.commit()
    session.close()
    return jid


def test_engine_version():
    assert ENGINE_VERSION == "ii-1.0.0"


def test_plan_determinism():
    _clear()
    jid = _job()
    session = TestingSession()
    job = session.get(Job, jid)
    a = build_questions(job=job, job_id=str(jid))
    b = build_questions(job=job, job_id=str(jid))
    session.close()
    assert a == b
    assert 5 <= len(a) <= 8


def test_plan_requires_entitlement():
    _clear()
    headers = _cand(f"nopay-{uuid.uuid4().hex[:6]}@example.com", plan=False)
    jid = _job()
    r = client.post(f"/api/v1/jobs/{jid}/interview-prep/plan", headers=headers, json={})
    assert r.status_code == 402


def test_invented_company_flagged():
    facts = [
        {"kind": "experience", "value": "Engineer — Acme", "confirmed": True, "source": "resume"},
    ]
    eval_ = evaluate_star_answer(
        answer_text=(
            "When I was at MegaCorp Unicorn I was responsible for a goal. "
            "I built systems and as a result we grew revenue by 99%."
        ),
        facts=facts,
    )
    assert eval_["unsupported_claim"] is True
    assert any("MegaCorp" in f or "Unsupported number" in f for f in eval_["flags"])


def test_grounded_star_passes_session():
    _clear()
    headers = _cand(f"m2-{uuid.uuid4().hex[:6]}@example.com")
    jid = _job()
    plan = client.post(f"/api/v1/jobs/{jid}/interview-prep/plan", headers=headers, json={})
    assert plan.status_code == 200, plan.text
    assert plan.json()["data"]["engine_version"] == "ii-1.0.0"

    created = client.post(
        "/api/v1/interview-mock/sessions",
        headers=headers,
        json={"job_id": str(jid)},
    )
    assert created.status_code == 200, created.text
    data = created.json()["data"]
    q = data["current_question"]
    assert q and q["question_id"]

    ans = client.post(
        f"/api/v1/interview-mock/sessions/{data['session_id']}/answers",
        headers=headers,
        json={
            "question_id": q["question_id"],
            "answer_text": (
                "When I was at Acme I was responsible for API latency. "
                "I built FastAPI services and as a result we cut latency by 15%."
            ),
        },
    )
    assert ans.status_code == 200, ans.text
    evaluation = ans.json()["data"]["last_evaluation"]
    assert evaluation["unsupported_claim"] is False
    assert evaluation["dimensions"]["structure"]["score"] >= 0.5
