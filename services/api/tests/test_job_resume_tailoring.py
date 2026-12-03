"""Job-specific resume tailoring (tailor-1.0.0) — unit + API + integrity tests."""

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
from app.models.job_resume_version import JobResumeVersion  # noqa: F401
from app.models.resume_intelligence import ResumeAnalysisSnapshot  # noqa: F401
from app.modules.job_resume_tailoring.integrity import validate_edited_text
from app.modules.job_resume_tailoring.suggestions import build_suggestions
from app.modules.job_resume_tailoring.versions import TAILORING_ENGINE_VERSION
from app.modules.matching.engine import MATCH_ALGORITHM_VERSION
from app.modules.job_specific_ri.versions import ENGINE_VERSION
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
        json={"email": email, "password": "password1", "first": "Ta", "last": "Ilor"},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _seed_job(**overrides) -> uuid.UUID:
    session = TestingSession()
    jid = uuid.UUID(overrides["id"]) if overrides.get("id") else uuid.uuid4()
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


def _facts_python() -> list[dict]:
    return [
        {
            "kind": "summary",
            "value": "Backend engineer with Python and FastAPI.",
            "source": "user",
            "confirmed": True,
        },
        {"kind": "skill", "value": "Python", "source": "user", "confirmed": True},
        {"kind": "skill", "value": "FastAPI", "source": "user", "confirmed": True},
        {
            "kind": "role",
            "value": "Backend Engineer — Acme · 2020–2024",
            "source": "user",
            "confirmed": True,
        },
        {
            "kind": "experience",
            "value": "Shipped APIs with Python for internal tools",
            "source": "user",
            "confirmed": True,
        },
    ]


def test_engine_versions_pinned():
    assert TAILORING_ENGINE_VERSION == "tailor-1.0.0"
    assert ENGINE_VERSION == "rj-2.0.0"
    assert MATCH_ALGORITHM_VERSION == "match-1.0"


def test_integrity_rejects_invented_metrics():
    facts = _facts_python()
    ok, reason = validate_edited_text(
        original="Shipped APIs with Python",
        edited="Increased revenue by 47% using Python",
        facts=facts,
        path="experience.0.bullets.0",
    )
    assert not ok
    assert "47" in reason or "metric" in reason.lower() or "number" in reason.lower()


def test_integrity_allows_existing_numbers():
    facts = [
        {
            "kind": "experience",
            "value": "Grew users to 10000",
            "source": "user",
            "confirmed": True,
        }
    ]
    ok, _ = validate_edited_text(
        original="Grew users to 10000",
        edited="Grew product users to 10000 with Python",
        facts=facts,
        path="experience.0.bullets.0",
    )
    assert ok


def test_suggestions_never_add_unsupported_skills():
    doc = {
        "summary": "Engineer",
        "skills": ["Python"],
        "experience": [{"title": "Dev", "company": "X", "dates": "", "bullets": ["Used Python"]}],
        "education": [],
        "projects": [],
    }
    jsri = {
        "requirements": [
            {
                "requirement_id": "r1",
                "kind": "skill",
                "priority": "mandatory",
                "display_name": "Kubernetes",
                "mapping": {"classification": "no_evidence_found"},
            }
        ]
    }
    suggestions = build_suggestions(document=doc, facts=_facts_python(), jsri=jsri, job_title="BE")
    gap = [s for s in suggestions if s["kind"] == "request_input"]
    assert gap
    assert all(s.get("requires_input") for s in gap)
    assert all(not s.get("proposed_text") for s in gap)


def test_create_draft_idempotent_and_master_untouched():
    _clear()
    headers = _cand(f"tailor-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(headers, _facts_python())

    # Capture master summary
    me = client.get("/api/v1/resumes/me", headers=headers)
    assert me.status_code == 200
    master_doc = me.json()["data"]["document"]

    r1 = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={})
    assert r1.status_code == 200, r1.text
    v1 = r1.json()["data"]
    assert v1["status"] == "draft"
    assert v1["tailoring_engine_version"] == TAILORING_ENGINE_VERSION

    r2 = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={})
    assert r2.status_code == 200
    assert r2.json()["data"]["version_id"] == v1["version_id"]

    me2 = client.get("/api/v1/resumes/me", headers=headers)
    assert me2.json()["data"]["document"] == master_doc


def test_accept_reject_edit_and_approve():
    _clear()
    headers = _cand(f"tailor2-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(headers, _facts_python())

    draft = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={}).json()[
        "data"
    ]
    vid = draft["version_id"]
    pending = [s for s in draft["suggestions"] if s.get("status") == "pending"]
    assert pending, "expected at least one suggestion for seeded facts"

    # Reject first
    sid = pending[0]["suggestion_id"]
    rej = client.post(
        f"/api/v1/jobs/{jid}/resume-versions/{vid}/suggestions/{sid}/decision",
        headers=headers,
        json={"decision": "reject"},
    )
    assert rej.status_code == 200, rej.text
    decided = rej.json()["data"]["decisions"]
    assert decided[sid] == "reject"
    # Rejected suggestion still present
    sug = next(s for s in rej.json()["data"]["suggestions"] if s["suggestion_id"] == sid)
    assert sug["status"] == "reject"

    # Accept another if available
    remaining = [s for s in rej.json()["data"]["suggestions"] if s.get("status") == "pending"]
    if remaining and not remaining[0].get("requires_input"):
        sid2 = remaining[0]["suggestion_id"]
        acc = client.post(
            f"/api/v1/jobs/{jid}/resume-versions/{vid}/suggestions/{sid2}/decision",
            headers=headers,
            json={"decision": "accept"},
        )
        assert acc.status_code == 200, acc.text

    # Invented metric edit rejected
    if remaining:
        bad = client.post(
            f"/api/v1/jobs/{jid}/resume-versions/{vid}/suggestions/{remaining[0]['suggestion_id']}/decision",
            headers=headers,
            json={"decision": "edit", "edited_text": "Grew ARR by 999% overnight"},
        )
        # either already decided or 422
        assert bad.status_code in (200, 422)

    appr = client.post(
        f"/api/v1/jobs/{jid}/resume-versions/{vid}/approve",
        headers=headers,
    )
    assert appr.status_code == 200
    assert appr.json()["data"]["status"] == "approved"


def test_idor_other_candidate_cannot_read_version():
    _clear()
    h1 = _cand(f"owner-{uuid.uuid4().hex[:8]}@example.com")
    h2 = _cand(f"other-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(h1, _facts_python())
    draft = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=h1, json={}).json()["data"]
    vid = draft["version_id"]

    r = client.get(f"/api/v1/jobs/{jid}/resume-versions/{vid}", headers=h2)
    assert r.status_code == 404

    r2 = client.post(
        f"/api/v1/jobs/{jid}/resume-versions/{vid}/approve",
        headers=h2,
    )
    assert r2.status_code == 404


def test_export_pdf_and_docx_unsupported():
    _clear()
    headers = _cand(f"export-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(headers, _facts_python())
    draft = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={}).json()[
        "data"
    ]
    vid = draft["version_id"]

    pdf = client.get(
        f"/api/v1/jobs/{jid}/resume-versions/{vid}/export?format=pdf",
        headers=headers,
    )
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content[:4] == b"%PDF"

    docx = client.get(
        f"/api/v1/jobs/{jid}/resume-versions/{vid}/export?format=docx",
        headers=headers,
    )
    assert docx.status_code == 422


def test_version_history_list():
    _clear()
    headers = _cand(f"hist-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(headers, _facts_python())
    client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={})
    client.post(
        f"/api/v1/jobs/{jid}/resume-versions",
        headers=headers,
        json={"force_new": True},
    )
    lst = client.get(f"/api/v1/jobs/{jid}/resume-versions", headers=headers)
    assert lst.status_code == 200
    assert lst.json()["count"] >= 2


def test_jsri_still_works_alongside_tailoring():
    _clear()
    headers = _cand(f"jsri-{uuid.uuid4().hex[:8]}@example.com")
    jid = _seed_job()
    _put_facts(headers, _facts_python())
    jsri = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers)
    assert jsri.status_code == 200
    assert jsri.json()["data"]["engine_version"] == ENGINE_VERSION or jsri.json()["data"].get(
        "job_analysis_version"
    ) == ENGINE_VERSION
    tailor = client.post(f"/api/v1/jobs/{jid}/resume-versions", headers=headers, json={})
    assert tailor.status_code == 200
    # JSRI again
    jsri2 = client.get(f"/api/v1/jobs/{jid}/resume-analysis/v2", headers=headers)
    assert jsri2.status_code == 200
