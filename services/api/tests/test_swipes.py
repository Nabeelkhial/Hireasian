import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_session
from app.main import app
from app.models.job import Base, Job
from app.models.swipe import Swipe  # noqa: F401 — register table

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


def _job() -> uuid.UUID:
    session = TestingSession()
    jid = uuid.uuid4()
    session.add(
        Job(
            id=jid,
            source="greenhouse",
            external_id="sw1",
            title="Engineer",
            company_name="Acme",
            location="SG",
            apply_url="https://example.com",
            description_text=None,
            is_active=True,
            content_hash="c" * 64,
            raw={},
        )
    )
    session.commit()
    session.close()
    return jid


def test_record_swipe_idempotent():
    app.dependency_overrides[get_session] = override_get_session
    jid = _job()
    r1 = client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid), "decision": "interested"},
        headers={"X-Device-Id": "dev-1"},
    )
    assert r1.status_code == 200
    assert r1.json()["decision"] == "interested"

    r2 = client.post(
        "/api/v1/swipes",
        json={"job_id": str(jid), "decision": "pass"},
        headers={"X-Device-Id": "dev-1"},
    )
    assert r2.status_code == 200
    assert r2.json()["decision"] == "pass"


def test_swipe_unknown_job():
    app.dependency_overrides[get_session] = override_get_session
    r = client.post(
        "/api/v1/swipes",
        json={"job_id": str(uuid.uuid4()), "decision": "pass"},
    )
    assert r.status_code == 404
