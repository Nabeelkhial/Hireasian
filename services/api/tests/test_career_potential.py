"""Career Potential Intelligence (cp-2.0.0) — unit + API + fairness tests."""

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
from app.models.career_potential import CareerDevelopmentPlan, CareerPotentialSnapshot  # noqa: F401
from app.models.job_resume_intelligence import JobResumeAnalysisSnapshot  # noqa: F401
from app.models.job_resume_version import JobResumeVersion  # noqa: F401
from app.models.resume_intelligence import ResumeAnalysisSnapshot  # noqa: F401
from app.modules.career_potential.analyze import analyze_career_potential
from app.modules.career_potential.versions import ENGINE_VERSION
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION
from app.modules.job_specific_ri.versions import ENGINE_VERSION as JSRI_ENGINE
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


def _cand(email: str) -> dict[str, str]:
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password1", "first": "Cp", "last": "I"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _put_facts(headers: dict[str, str], facts: list[dict]) -> None:
    r = client.put("/api/v1/resumes/facts", headers=headers, json={"facts": facts})
    assert r.status_code == 200, r.text


def _se_facts() -> list[dict]:
    return [
        {
            "kind": "role",
            "value": "Software Engineer — Acme · 2020–2024",
            "source": "user",
            "confirmed": True,
        },
        {
            "kind": "experience",
            "value": "Built APIs with Python and FastAPI",
            "source": "user",
            "confirmed": True,
        },
        {"kind": "skill", "value": "Python", "source": "user", "confirmed": True},
        {"kind": "skill", "value": "SQL", "source": "user", "confirmed": True},
    ]


def test_versions_pinned_and_separate():
    assert ENGINE_VERSION == "cp-2.0.0"
    assert MATCH_ALGORITHM_VERSION == "match-1.0"
    assert JSRI_ENGINE == "rj-2.0.0"


def test_no_employability_score():
    out = analyze_career_potential(facts=_se_facts(), candidate_key="t1")
    assert out["overall_employability_score"] is None
    for p in out["pathways"]:
        assert p["readiness"]["overall_employability_score"] is None
        assert p["guarantee"] is False


def test_api_analyze_idempotent_and_idor():
    _clear()
    h1 = _cand(f"cpi-a-{uuid.uuid4().hex[:8]}@example.com")
    h2 = _cand(f"cpi-b-{uuid.uuid4().hex[:8]}@example.com")
    _put_facts(h1, _se_facts())

    r1 = client.get("/api/v1/me/career-potential/v2", headers=h1)
    assert r1.status_code == 200, r1.text
    sid = r1.json()["data"]["snapshot_id"]
    assert r1.json()["data"]["engine_version"] == ENGINE_VERSION

    r2 = client.post("/api/v1/me/career-potential/v2/analyze", headers=h1)
    assert r2.status_code == 200
    assert r2.json()["data"]["snapshot_id"] == sid

    other = client.get(f"/api/v1/me/career-potential/v2/snapshots/{sid}", headers=h2)
    assert other.status_code == 404


def test_pathways_and_plans():
    _clear()
    h = _cand(f"cpi-p-{uuid.uuid4().hex[:8]}@example.com")
    _put_facts(h, _se_facts())
    paths = client.get("/api/v1/me/career-potential/v2/pathways", headers=h)
    assert paths.status_code == 200
    data = paths.json()["data"]
    assert isinstance(data, list)
    if data:
        pid = data[0]["pathway_id"]
        detail = client.get(f"/api/v1/me/career-potential/v2/pathways/{pid}", headers=h)
        assert detail.status_code == 200
        plan = client.post(
            "/api/v1/me/career-potential/v2/plans",
            headers=h,
            json={"pathway_id": pid, "title": "My plan", "horizon": "short"},
        )
        assert plan.status_code == 200, plan.text
        plan_id = plan.json()["data"]["plan_id"]
        ms = client.post(
            f"/api/v1/me/career-potential/v2/plans/{plan_id}/milestones",
            headers=h,
            json={"title": "Ship a SQL dashboard"},
        )
        assert ms.status_code == 200
        assert len(ms.json()["data"]["body"]["milestones"]) >= 1


def test_counterfactual_prestige_does_not_change_pathways():
    base = _se_facts()
    prestige = base + [
        {
            "kind": "education",
            "value": "BSc Computer Science — Harvard University",
            "source": "user",
            "confirmed": True,
        }
    ]
    plain = base + [
        {
            "kind": "education",
            "value": "BSc Computer Science — Regional State College",
            "source": "user",
            "confirmed": True,
        }
    ]
    a = analyze_career_potential(facts=prestige, candidate_key="p1")
    b = analyze_career_potential(facts=plain, candidate_key="p2")
    ids_a = {p["pathway_id"] for p in a["pathways"]}
    ids_b = {p["pathway_id"] for p in b["pathways"]}
    assert ids_a == ids_b


def test_master_facts_unchanged_after_plan():
    _clear()
    h = _cand(f"cpi-m-{uuid.uuid4().hex[:8]}@example.com")
    _put_facts(h, _se_facts())
    before = client.get("/api/v1/resumes/me", headers=h).json()["data"]["facts"]
    client.post(
        "/api/v1/me/career-potential/v2/plans",
        headers=h,
        json={"pathway_id": "pw_se_to_tpm", "title": "TPM plan", "horizon": "medium"},
    )
    after = client.get("/api/v1/resumes/me", headers=h).json()["data"]["facts"]
    assert before == after
