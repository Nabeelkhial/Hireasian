"""Milestone 10/11 ops — outbox stats behind ops auth."""

from __future__ import annotations

import os

os.environ["HIREASIAN_OPS_TOKEN"] = "test-ops-token"

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import Base

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)

OPS = {"X-Ops-Token": os.getenv("HIREASIAN_OPS_TOKEN", "test-ops-token")}


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def test_outbox_stats_requires_ops():
    assert client.get("/api/v1/ops/outbox/stats").status_code == 401
    r = client.get("/api/v1/ops/outbox/stats", headers=OPS)
    assert r.status_code == 200
    body = r.json()["data"]
    assert "by_status" in body
    assert body["pending"] >= 0