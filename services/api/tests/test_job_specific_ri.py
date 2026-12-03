"""Job-Specific Resume Intelligence (rj-2.0.0) — unit + API tests."""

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
from app.models.job_resume_intelligence import JobResumeAnalysisSnapshot  # noqa: F401
from app.models.resume_intelligence import ResumeAnalysisSnapshot  # noqa: F401
from app.modules.job_specific_ri.analyze import analyze_job_resume
from app.modules.job_specific_ri.requirements import extract_job_requirements
from app.modules.job_specific_ri.versions import ENGINE_VERSION
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION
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
        json={"email": email, "password": "password1", "first": "Js", "last": "Ri"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _seed_job(**overrides) -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    job = Job(
        id=jid,
        source="test",
        external_id=str(uuid.uuid4())[:12],
        title=overrides.get("title", "Backend Engineer"),
        company_name=overrides.get("company_name", "Acme"),
        location=overrides.get("location", "Singapore"),
        apply_url="https://example.com/apply",
        description_text=overrides.get(
            "description_text",
            "Requirements\n- Python\n- FastAPI\nNice to have\n- Kubernetes\nResponsibilities\n- Build APIs",
        ),
        skills=overrides.get("skills", ["Python", "FastAPI"]),
        preferred_skills=overrides.get("preferred_skills", ["Kubernetes"]),
        is_active=overrides.get("is_active", True),
        content_hash=str(uuid.uuid4()).replace("-", "") + "0" * 16,
        raw={},
    )
    session.add(job)
    session.commit()
    session.close()
    return jid


def _put_facts(headers: dict[str, str], facts: list[dict]) -> None:
    r = client.put("/api/v1/resumes/facts", headers=headers, json={"facts": facts})
    assert r.status_code == 200, r.text


def test_match_1_0_unchanged_constant():
    assert MATCH_ALGORITHM_VERSION == "match-1.0"
    assert ENGINE_VERSION == "rj-2.0.0"


def test_extraction_structured_and_sections():
    out = extract_job_requirements(
        {
            "skills": ["Python"],
            "preferred_skills": ["Docker"],
            "description_text": "Requirements\n- FastAPI\nNice to have\n- Kubernetes\nAbout us\nWe casually mention React culture.",
        }
    )
    ids = {r.get("skill_id") for r in out["requirements"] if r.get("skill_id")}
    assert "ha_skill_python" in ids
    assert "ha_skill_docker" in ids
    assert "ha_skill_fastapi" in ids
    # React only in unsectioned "About us" — must not invent mandatory
    react_mand = [
        r
        for r in out["requirements"]
        if r.get("skill_id") == "ha_skill_react" and r.get("priority") == "mandatory"
    ]
    assert react_mand == []


def test_analyze_separates_demonstrated_and_claimed():
    job = {
        "skills": ["Python", "Kubernetes"],
        "preferred_skills": [],
        "description_text": "Requirements\n- Python\n- Kubernetes",
    }
    facts = [
        {
            "kind": "experience",
            "value": "Built FastAPI services in Python with measurable latency wins of 40%.",
            "confirmed": True,
        },
        {"kind": "skill", "value": "Python, FastAPI", "confirmed": True},
    ]
    out = analyze_job_resume(candidate_id="c1", job=job, facts=facts, job_id="j1")
    assert out["overall_jsri_score"] is None
    assert out["job_analysis_version"] == "rj-2.0.0"
    by = {r["skill_id"]: r["mapping"]["classification"] for r in out["requirements"] if r.get("skill_id")}
    assert by.get("ha_skill_python") == "demonstrated_employment"
    assert by.get("ha_skill_kubernetes") == "no_evidence_found"
    cov = out["requirement_coverage"]["mandatory_skills"]
    assert cov["demonstrated_fraction"] is not None
    assert cov["demonstrated_fraction"] > 0


def test_api_job_resume_analysis_and_match_block():
    _clear()
    headers = _cand(f"jsri-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(
        headers,
        [
            {
                "kind": "experience",
                "value": "Built FastAPI services in Python with measurable latency wins of 40%.",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "e",
                "section": "Experience",
                "text": "Built FastAPI services in Python with measurable latency wins of 40%.",
            },
            {
                "kind": "skill",
                "value": "Python, FastAPI",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "s",
                "section": "Skills",
                "text": "Python, FastAPI",
            },
        ],
    )
    r = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers)
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert data["job_analysis_version"] == "rj-2.0.0"
    assert data["overall_jsri_score"] is None
    assert data["match_1_0"]["algorithm_version"] == "match-1.0"
    assert "requirement_coverage" in data
    assert isinstance(data["requirements"], list)

    # Idempotent re-analyze
    r2 = client.post(f"/api/v1/jobs/{jid}/resume-analysis/v2/analyze", headers=headers)
    assert r2.status_code == 200
    assert r2.json()["data"]["snapshot_id"] == data["snapshot_id"]

    # History
    hist = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2/snapshots", headers=headers)
    assert hist.status_code == 200
    assert hist.json()["count"] >= 1

    # Requirements endpoint
    reqs = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2/requirements", headers=headers)
    assert reqs.status_code == 200
    assert isinstance(reqs.json()["data"], list)

    # Improvement decision does not mutate facts
    imps = data.get("improvements") or []
    if imps:
        iid = imps[0]["improvement_id"]
        d = client.post(
            f"/api/v1/jobs/{jid}/resume-analysis/v2/improvements/{iid}/decision",
            headers=headers,
            json={"decision": "accept"},
        )
        assert d.status_code == 200, d.text
        assert d.json()["data"]["improvement_decisions"][iid] == "accept"
        facts = client.get("/api/v1/resumes/facts", headers=headers)
        assert facts.status_code == 200


def test_idor_snapshot_and_other_candidate():
    _clear()
    h1 = _cand(f"jsri-a-{uuid.uuid4().hex[:8]}@example.com")
    h2 = _cand(f"jsri-b-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(
        h1,
        [
            {
                "kind": "skill",
                "value": "Python",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "s",
                "section": "Skills",
                "text": "Python",
            }
        ],
    )
    r = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=h1)
    assert r.status_code == 200
    sid = r.json()["data"]["snapshot_id"]
    denied = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2/snapshots/{sid}", headers=h2)
    assert denied.status_code == 404


def test_closed_job_returns_410():
    _clear()
    headers = _cand(f"jsri-c-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job(is_active=False)
    r = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers)
    assert r.status_code == 410


def test_stale_after_facts_change():
    _clear()
    headers = _cand(f"jsri-d-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job(skills=["Python"], preferred_skills=[])
    _put_facts(
        headers,
        [
            {
                "kind": "skill",
                "value": "Python",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "s",
                "section": "Skills",
                "text": "Python",
            }
        ],
    )
    a = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers).json()["data"]
    _put_facts(
        headers,
        [
            {
                "kind": "skill",
                "value": "Python",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "s",
                "section": "Skills",
                "text": "Python",
            },
            {
                "kind": "experience",
                "value": "Built FastAPI services in Python with measurable latency wins of 40%.",
                "confirmed": True,
                "source": "user_entered",
                "evidence": "e",
                "section": "Experience",
                "text": "Built FastAPI services in Python with measurable latency wins of 40%.",
            },
        ],
    )
    b = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers).json()["data"]
    assert a["source_facts_revision"] != b["source_facts_revision"]
    assert a["snapshot_id"] != b["snapshot_id"]


def test_unauthenticated_401():
    _clear()
    jid = _seed_job()
    r = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2")
    assert r.status_code in (401, 403)
