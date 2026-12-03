import uuid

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


def _clear():
    session = TestingSession()
    for row in session.scalars(select(Job)).all():
        session.delete(row)
    session.commit()
    session.close()


def test_get_job_detail():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    job_id = uuid.uuid4()
    session = TestingSession()
    session.add(
        Job(
            id=job_id,
            source="greenhouse",
            external_id="detail-1",
            title="Senior Backend Engineer",
            company_name="Acme",
            location="Singapore",
            apply_url="https://example.com/apply",
            description_text="Build APIs across Asia.",
            is_active=True,
            content_hash="c" * 64,
            raw={},
        )
    )
    session.commit()
    session.close()

    r = client.get(f"/api/v1/jobs/{job_id}")
    assert r.status_code == 200
    body = r.json()["data"]
    assert body["title"] == "Senior Backend Engineer"
    assert body["description_text"] == "Build APIs across Asia."
    assert body["fit_score"] is None


def test_get_job_not_found():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    r = client.get(f"/api/v1/jobs/{uuid.uuid4()}")
    assert r.status_code == 404


def test_get_inactive_job_not_found():
    app.dependency_overrides[get_session] = override_get_session
    _clear()
    job_id = uuid.uuid4()
    session = TestingSession()
    session.add(
        Job(
            id=job_id,
            source="greenhouse",
            external_id="closed-1",
            title="Closed",
            company_name="Acme",
            location="KL",
            apply_url="https://example.com/2",
            description_text="Gone",
            is_active=False,
            content_hash="d" * 64,
            raw={},
        )
    )
    session.commit()
    session.close()
    r = client.get(f"/api/v1/jobs/{job_id}")
    assert r.status_code == 410
    assert r.json()["detail"]["code"] == "job_closed"
