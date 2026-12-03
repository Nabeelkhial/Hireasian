import os
from datetime import datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Application, Base, Candidate, Job, JobReport, Swipe  # noqa: F401
from app.platform.outbox import Outbox
from app.platform.workflow import register_workflow, run_workflow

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


def test_jobs_search_postgres_fallback(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    monkeypatch.setenv("TYPESENSE_ENABLED", "0")

    session = TestingSession()
    session.add(
        Job(
            id=uuid4(),
            source="greenhouse",
            external_id="s1",
            title="Payments Platform Engineer",
            company_name="Nova",
            location="Singapore",
            apply_url="https://example.com",
            description_text="fastapi python",
            is_active=True,
            content_hash="a" * 64,
            raw={},
            fetched_at=datetime.now(timezone.utc),
        )
    )
    session.commit()
    session.close()

    r = client.get("/api/v1/jobs", params={"q": "Payments"})
    assert r.status_code == 200
    body = r.json()
    assert body["meta"]["search_backend"] == "postgres"
    assert body["meta"]["count"] >= 1
    assert "Payments" in body["data"][0]["title"]


def test_stack_status_endpoint(monkeypatch):
    monkeypatch.setenv("TYPESENSE_ENABLED", "0")
    monkeypatch.setenv("TEMPORAL_ENABLED", "0")
    monkeypatch.setenv("HIREASIAN_OPS_TOKEN", "test-ops-token")
    r = client.get("/api/v1/ops/stack", headers={"X-Ops-Token": "test-ops-token"})
    assert r.status_code == 200
    data = r.json()
    assert data["typesense_enabled"] is False
    assert data["temporal_enabled"] is False
    denied = client.get("/api/v1/ops/stack")
    assert denied.status_code == 401


def test_run_workflow_inline_when_temporal_off(monkeypatch):
    monkeypatch.setenv("TEMPORAL_ENABLED", "0")

    def boom_then_ok(payload: dict):
        if payload.get("_fail"):
            payload.pop("_fail")
            raise RuntimeError("transient")
        return {"ok": True, "n": payload.get("n", 0)}

    register_workflow("test.seam", boom_then_ok)
    out = run_workflow("test.seam", key="k1", input={"n": 3, "_fail": True}, max_attempts=3)
    assert out == {"ok": True, "n": 3}


def test_run_workflow_falls_back_when_temporal_unreachable(monkeypatch):
    monkeypatch.setenv("TEMPORAL_ENABLED", "1")
    monkeypatch.setenv("TEMPORAL_HOST", "127.0.0.1:1")
    monkeypatch.setenv("TEMPORAL_TIMEOUT_SEC", "2")

    register_workflow("test.fallback", lambda inp: {"echo": inp.get("x")})
    out = run_workflow("test.fallback", key="k2", input={"x": "hi"})
    assert out == {"echo": "hi"}


def test_reindex_endpoint_soft_ok(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    monkeypatch.setenv("TYPESENSE_ENABLED", "0")
    monkeypatch.setenv("HIREASIAN_OPS_TOKEN", "test-ops-token")
    r = client.post(
        "/api/v1/ops/search/reindex",
        headers={"X-Ops-Token": "test-ops-token"},
    )
    assert r.status_code == 200
    assert r.json()["indexed"] == 0
    assert r.json()["typesense"] is False
