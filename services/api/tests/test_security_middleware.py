"""Security headers + global IP rate limit middleware."""

from __future__ import annotations

import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.db import get_session
from app.main import app
from app.models import Base
from app.modules.rate_limit import reset_rate_limits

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


@pytest.fixture(autouse=True)
def _reset(monkeypatch):
    app.dependency_overrides[get_session] = override_get_session
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "1")
    monkeypatch.delenv("HIREASIAN_ENV", raising=False)
    reset_rate_limits()
    yield
    reset_rate_limits()


def test_security_headers_present():
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.headers.get("X-Content-Type-Options") == "nosniff"
    assert r.headers.get("X-Frame-Options") == "DENY"
    assert "strict-origin" in (r.headers.get("Referrer-Policy") or "").lower()


def test_hsts_only_in_production(monkeypatch):
    monkeypatch.setenv("HIREASIAN_ENV", "production")
    r = client.get("/api/v1/health")
    assert "max-age=" in (r.headers.get("Strict-Transport-Security") or "")


def test_global_rate_limit_trips(monkeypatch):
    monkeypatch.delenv("HIREASIAN_DISABLE_RATE_LIMIT", raising=False)
    monkeypatch.setenv("HIREASIAN_DISABLE_RATE_LIMIT", "0")
    monkeypatch.setenv("HIREASIAN_GLOBAL_RATE_LIMIT", "3")
    monkeypatch.setenv("HIREASIAN_GLOBAL_RATE_WINDOW", "60")
    reset_rate_limits()

    # Health is exempt
    for _ in range(5):
        assert client.get("/api/v1/health").status_code == 200

    codes = []
    for _ in range(5):
        codes.append(client.get("/api/v1/integrations/status").status_code)
    assert 429 in codes
    assert codes.count(200) >= 1
