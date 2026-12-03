import json
import uuid
from pathlib import Path

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard  # noqa: F401 — register metadata
from app.models.ingestion_sync_run import IngestionSyncRun  # noqa: F401
from app.models.job import Base, Job
from app.models.job_source import JobSource  # noqa: F401
from hireasian_ingestion.normalize import parse_greenhouse_board
from hireasian_ingestion.upsert import upsert_jobs

FIXTURE = Path(__file__).parent / "fixtures" / "greenhouse_board.json"


def _session() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    return Session(engine)


def test_upsert_idempotent():
    payload = json.loads(FIXTURE.read_text())
    jobs = parse_greenhouse_board(payload, board_token="acme", company_name="Acme")
    session = _session()

    first = upsert_jobs(session, jobs)
    assert first.inserted == 2
    assert first.updated == 0
    assert session.scalar(select(func.count()).select_from(Job)) == 2

    second = upsert_jobs(session, jobs)
    assert second.inserted == 0
    assert second.updated == 0
    assert second.skipped == 2
    assert session.scalar(select(func.count()).select_from(Job)) == 2


def test_upsert_updates_when_hash_changes():
    session = _session()
    payload = json.loads(FIXTURE.read_text())
    jobs = parse_greenhouse_board(payload, board_token="acme", company_name="Acme")
    upsert_jobs(session, jobs)

    changed = jobs[0]
    from dataclasses import replace

    updated_job = replace(changed, title="Senior Backend Engineer II", content_hash="x" * 64)
    result = upsert_jobs(session, [updated_job])
    assert result.updated == 1
    row = session.scalar(select(Job).where(Job.external_id == changed.external_id))
    assert row is not None
    assert row.title == "Senior Backend Engineer II"
