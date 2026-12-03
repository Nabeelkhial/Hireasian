import uuid

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard  # noqa: F401
from app.models.ingestion_sync_run import IngestionSyncRun  # noqa: F401
from app.models.job import Base, Job
from app.models.job_source import JobSource  # noqa: F401


@pytest.fixture()
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        yield s


def test_job_unique_source_external_id(session: Session):
    job = Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="123",
        title="Engineer",
        company_name="Acme",
        location="Singapore",
        apply_url="https://example.com/jobs/123",
        description_text="Build things",
        is_active=True,
        content_hash="abc",
        raw={"id": 123},
    )
    session.add(job)
    session.commit()

    dup = Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="123",
        title="Engineer",
        company_name="Acme",
        location="Singapore",
        apply_url="https://example.com/jobs/123",
        description_text="Build things",
        is_active=True,
        content_hash="abc",
        raw={"id": 123},
    )
    session.add(dup)
    with pytest.raises(IntegrityError):
        session.commit()


def test_job_round_trip(session: Session):
    job = Job(
        id=uuid.uuid4(),
        source="greenhouse",
        external_id="99",
        title="PM",
        company_name="Beta",
        location=None,
        apply_url="https://example.com/jobs/99",
        description_text=None,
        is_active=True,
        content_hash="def",
        raw={},
    )
    session.add(job)
    session.commit()
    found = session.scalar(select(Job).where(Job.external_id == "99"))
    assert found is not None
    assert found.title == "PM"
