import gzip
import json

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard
from app.models.job import Base
from hireasian_ingestion.registry import REGISTRY_PATH, import_registry


def _session() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    return Session(engine)


def _write(path, rows):
    with gzip.open(path, "wt", encoding="utf-8") as fh:
        for r in rows:
            fh.write((r if isinstance(r, str) else json.dumps(r)) + "\n")


def test_import_registry_activates_only_schedulable_and_is_idempotent(tmp_path):
    src = tmp_path / "boards.ndjson.gz"
    _write(src, [
        {"ats": "greenhouse", "region": "us", "board": "vercel", "name": "Vercel", "source": "community", "contribution": "c1"},
        {"ats": "greenhouse", "region": "eu", "board": "vercel", "name": "Vercel EU"},
        {"ats": "workday", "board": "nvidia/wd5/Site", "name": "NVIDIA", "workday_host": "jobs"},
        {"ats": "lever", "board": "gone", "name": "Gone", "retired": True},
        "not json",
    ])
    session = _session()

    stats = import_registry(session, src, activate=True)
    assert stats == {"created": 3, "skipped": 0, "invalid": 2, "active": 3}

    boards = {b.board_identifier: b for b in session.scalars(select(CompanyBoard))}
    assert boards["vercel"].is_active and boards["vercel"].next_sync_at is not None
    assert boards["vercel"].metadata_json["source"] == "community"
    assert boards["vercel@eu"].is_active  # EU boards are served by the same Greenhouse API
    assert boards["nvidia/wd5/Site"].is_active  # native Workday adapter

    again = import_registry(session, src, activate=True)
    assert again["created"] == 0 and again["skipped"] == 3


def test_vendored_registry_is_present():
    with gzip.open(REGISTRY_PATH, "rt", encoding="utf-8") as fh:
        first = json.loads(fh.readline())
    assert {"ats", "board", "name", "careers_url"} <= first.keys()
