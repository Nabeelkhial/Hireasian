"""Milestone 4 — ops ingestion contract shapes (metrics, freshness, corridor)."""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

os.environ["TYPESENSE_ENABLED"] = "0"

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models import Base, Job  # noqa: F401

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

OPS_HEADERS = {"X-Ops-Token": "test-ops-token"}


def _clear():
    session = TestingSession()
    for table in reversed(Base.metadata.sorted_tables):
        session.execute(table.delete())
    session.commit()
    session.close()


def _seed_jobs():
    session = TestingSession()
    now = datetime.now(timezone.utc)
    specs = [
        now,
        now - timedelta(days=3),
        now - timedelta(days=20),
        now - timedelta(days=60),
        now - timedelta(days=120),
        None,
    ]
    for i, fetched in enumerate(specs):
        session.add(
            Job(
                id=uuid.uuid4(),
                source="greenhouse",
                external_id=f"ext-{i}",
                title=f"Role {i}",
                company_name="Co",
                apply_url="https://example.com",
                description_text="",
                is_active=True,
                content_hash=uuid.uuid4().hex,
                raw={},
                fetched_at=fetched,
            )
        )
    session.commit()
    session.close()


def test_ingestion_metrics_contract():
    app.dependency_overrides[get_session] = override_get_session
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    _clear()
    _seed_jobs()
    r = client.get("/api/v1/ops/ingestion/metrics", headers=OPS_HEADERS)
    assert r.status_code == 200, r.text
    body = r.json()
    for key in (
        "active_jobs",
        "quarantined_jobs",
        "expired_jobs",
        "boards_registered",
        "boards_active",
        "boards",
        "scheduler_enabled",
    ):
        assert key in body
    assert body["active_jobs"] == 6


def test_freshness_summary_contract():
    app.dependency_overrides[get_session] = override_get_session
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    _clear()
    _seed_jobs()
    r = client.get("/api/v1/ops/ingestion/freshness-summary", headers=OPS_HEADERS)
    assert r.status_code == 200, r.text
    body = r.json()
    assert "active_jobs" in body
    assert "buckets" in body
    buckets = body["buckets"]
    for key in ("0_7d", "8_30d", "31_90d", "91d_plus", "unknown"):
        assert key in buckets
        assert isinstance(buckets[key], int)
    assert "bucket_labels" in body
    assert "generated_at" in body
    assert sum(buckets.values()) == body["active_jobs"]
    assert body["active_jobs"] == 6
    # At least one fresh and one stale/unknown signal present after seed
    assert buckets["0_7d"] >= 1
    assert buckets["91d_plus"] + buckets["unknown"] >= 1


def test_corridor_inventory_contract():
    app.dependency_overrides[get_session] = override_get_session
    os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"
    _clear()
    _seed_jobs()
    r = client.get("/api/v1/ops/marketplace/corridor-inventory", headers=OPS_HEADERS)
    assert r.status_code == 200, r.text
    data = r.json()["data"]
    assert "active_jobs_total" in data
    assert "corridor_active_jobs" in data
    assert "priority_supply_gaps" in data