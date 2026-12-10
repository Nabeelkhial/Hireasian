"""Phase 6 marketplace search filters — Postgres path (Typesense disabled)."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

os.environ["TYPESENSE_ENABLED"] = "0"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models.job import Base, Job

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


def _force_postgres(monkeypatch):
    monkeypatch.setenv("TYPESENSE_ENABLED", "0")
    import app.modules.search.jobs_index as jobs_index

    jobs_index._client = None
    jobs_index._ensured = False
    jobs_index._down_until = 0.0


def _clear():
    session = TestingSession()
    for row in session.scalars(select(Job)).all():
        session.delete(row)
    session.commit()
    session.close()


def _add(**kwargs) -> Job:
    session = TestingSession()
    now = datetime.now(timezone.utc)
    job = Job(
        id=uuid.uuid4(),
        source=kwargs.get("source", "greenhouse"),
        external_id=kwargs.get("external_id", str(uuid.uuid4())[:8]),
        title=kwargs["title"],
        company_name=kwargs.get("company_name", "Acme"),
        location=kwargs.get("location"),
        apply_url=kwargs.get("apply_url", "https://example.com/apply"),
        description_text=kwargs.get("description_text", "Role"),
        is_active=kwargs.get("is_active", True),
        content_hash=kwargs.get("content_hash", uuid.uuid4().hex),
        raw={},
        country_code=kwargs.get("country_code"),
        city=kwargs.get("city"),
        workplace_type=kwargs.get("workplace_type"),
        employment_type=kwargs.get("employment_type"),
        seniority=kwargs.get("seniority"),
        salary_min=kwargs.get("salary_min"),
        salary_max=kwargs.get("salary_max"),
        salary_currency=kwargs.get("salary_currency"),
        company_industry=kwargs.get("company_industry"),
        skills=kwargs.get("skills"),
        fetched_at=kwargs.get("fetched_at", now),
        status=kwargs.get("status", "active"),
    )
    session.add(job)
    session.commit()
    jid = job.id
    session.close()
    return jid


def test_filter_country_code(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="PK Eng", country_code="PK", location="Karachi")
    _add(title="SG Eng", country_code="SG", location="Singapore")
    r = client.get("/api/v1/jobs", params={"country_code": "PK"})
    assert r.status_code == 200
    body = r.json()
    assert body["meta"]["count"] == 1
    assert body["data"][0]["country_code"] == "PK"
    assert "country_code" in body["meta"]["supported_filters"]


def test_filter_workplace_remote(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="Remote", workplace_type="remote", remote_scope="worldwide")
    _add(title="Office", workplace_type="onsite", country_code="SG")
    r = client.get("/api/v1/jobs", params={"workplace_type": "remote"})
    assert r.status_code == 200
    assert r.json()["meta"]["count"] == 1
    assert r.json()["data"][0]["workplace_type"] == "remote"


def test_filter_employment_and_seniority(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="FT Senior", employment_type="full_time", seniority="senior")
    _add(title="Contract Junior", employment_type="contract", seniority="junior")
    r = client.get(
        "/api/v1/jobs",
        params={"employment_type": "full_time", "seniority": "senior"},
    )
    assert r.status_code == 200
    assert r.json()["meta"]["count"] == 1


def test_filter_salary_range_and_currency(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="High", salary_min=80000, salary_max=120000, salary_currency="USD")
    _add(title="Low", salary_min=20000, salary_max=40000, salary_currency="USD")
    _add(title="PKR", salary_min=200000, salary_max=400000, salary_currency="PKR")
    r = client.get(
        "/api/v1/jobs",
        params={"salary_min": 70000, "salary_currency": "USD"},
    )
    assert r.status_code == 200
    assert r.json()["meta"]["count"] == 1
    assert r.json()["data"][0]["title"] == "High"


def test_filter_city_and_company(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="A", company_name="Stripe", city="Dubai", location="Dubai, UAE", country_code="AE")
    _add(title="B", company_name="Acme", city="Karachi", location="Karachi", country_code="PK")
    r = client.get("/api/v1/jobs", params={"company": "Strip"})
    assert r.json()["meta"]["count"] == 1
    r2 = client.get("/api/v1/jobs", params={"city": "Karachi"})
    assert r2.json()["meta"]["count"] == 1


def test_filter_industry_and_q(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    _add(title="Payments Engineer", company_industry="fintech", description_text="payments rails")
    _add(title="Nurse", company_industry="healthcare", description_text="clinical")
    r = client.get("/api/v1/jobs", params={"q": "Payments", "industry": "fintech"})
    assert r.status_code == 200
    assert r.json()["meta"]["count"] == 1


def test_pagination_and_sort(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    now = datetime.now(timezone.utc)
    _add(title="Old", fetched_at=now - timedelta(days=5), salary_max=10)
    _add(title="New", fetched_at=now, salary_max=50)
    _add(title="Mid", fetched_at=now - timedelta(days=1), salary_max=100)
    r = client.get("/api/v1/jobs", params={"limit": 2, "offset": 0, "sort": "recent"})
    assert r.json()["meta"]["count"] == 2
    assert r.json()["data"][0]["title"] == "New"
    r2 = client.get("/api/v1/jobs", params={"sort": "salary_desc"})
    assert r2.json()["data"][0]["title"] == "Mid"


def test_posted_after(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    now = datetime.now(timezone.utc)
    _add(title="Fresh", fetched_at=now)
    _add(title="Stale", fetched_at=now - timedelta(days=30))
    cutoff = (now - timedelta(days=7)).isoformat()
    r = client.get("/api/v1/jobs", params={"posted_after": cutoff})
    assert r.json()["meta"]["count"] == 1
    assert r.json()["data"][0]["title"] == "Fresh"


def test_presentation_fields_honest_unknowns(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    jid = _add(title="Sparse", location=None, country_code=None)
    r = client.get(f"/api/v1/jobs/{jid}")
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["location"] is None
    assert data["country_code"] is None
    assert data["salary_min"] is None
    assert data["source_attribution"]


def test_related_jobs(monkeypatch):
    _force_postgres(monkeypatch)
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    a = _add(title="A", company_name="Acme", country_code="SG", skills=["python"])
    _add(title="B", company_name="Acme", country_code="SG", skills=["python", "sql"])
    _add(title="C", company_name="Other", country_code="US", skills=["java"])
    r = client.get(f"/api/v1/jobs/{a}/related")
    assert r.status_code == 200
    assert r.json()["meta"]["count"] >= 1


def test_related_jobs_only_suggest_roles_open_to_the_candidates_country(monkeypatch):
    from app.api.v1.jobs import related_jobs
    from app.models import Candidate

    _force_postgres(monkeypatch)
    _clear()
    us_only = _add(title="Remote US", workplace_type="remote", country_code="US", skills=["python"])
    _add(title="Remote US 2", workplace_type="remote", country_code="US", skills=["python"])
    _add(title="Remote anywhere", workplace_type="remote", skills=["python"])
    _add(title="Lahore", country_code="PK", skills=["python"])
    session = TestingSession()
    for j in session.scalars(select(Job).where(Job.title.like("Remote US%"))):
        j.eligible_countries = ["US"]
    session.commit()
    me = Candidate(id=uuid.uuid4(), auth_sub="x", email="pk@example.com", country="", profile={"country_code": "PK"})
    titles = {j.title for j in related_jobs(us_only, session=session, candidate=me, limit=5).data}
    anon = {j.title for j in related_jobs(us_only, session=session, candidate=None, limit=5).data}
    session.close()
    assert titles == {"Remote anywhere", "Lahore"}
    assert "Remote US 2" in anon  # no candidate country: unchanged behaviour


def test_skill_aliases_fold_into_one_requirement():
    from types import SimpleNamespace

    from app.modules.matching.engine import _has_evidence, _job_required_skills

    job = SimpleNamespace(skills=["go", "golang", "postgres", "postgresql", "k8s"])
    assert _job_required_skills(job) == ["go", "postgres", "kubernetes"]
    assert _has_evidence("go", "Golang\nSQL", "")
    assert _has_evidence("kubernetes", "k8s", "")
    assert not _has_evidence("go", "", "Owned the go-to-market plan")
