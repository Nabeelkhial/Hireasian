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


def override_get_session():
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_session] = override_get_session
client = TestClient(app)


def test_health():
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "service": "api", "version": "0.1.0"}


def test_health_ready():
    r = client.get("/api/v1/health/ready")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ready"
    assert body["checks"]["database"]["ok"] is True
    assert "password" not in r.text.lower()
    assert "secret" not in r.text.lower()


def test_health_metrics_and_request_id():
    r = client.get("/api/v1/health/metrics", headers={"X-Request-Id": "lab-req-1"})
    assert r.status_code == 200
    body = r.json()
    assert body["service"] == "api"
    assert "uptime_seconds" in body
    assert "password" not in r.text.lower()
    assert r.headers.get("X-Request-Id") == "lab-req-1"


def test_integrations_status_honest_blocked():
    r = client.get("/api/v1/integrations/status")
    assert r.status_code == 200
    data = r.json()["data"]
    assert data["email"]["status"] == "blocked"
    assert data["email"]["configured"] is False
    assert data["push"]["status"] == "blocked"
    assert data["store_billing"]["status"] == "blocked"
    assert data["posthog"]["configured"] is False
    # Never leak credential values (env var *names* in detail copy are OK).
    assert "sk_live" not in r.text
    assert "sk_test" not in r.text
    assert "phc_" not in r.text
