import os
import uuid
from datetime import datetime, timezone

os.environ["TYPESENSE_ENABLED"] = "0"

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.models.company_board import CompanyBoard
from app.models.ingestion_sync_run import IngestionSyncRun  # noqa: F401
from app.models.job import Base, Job  # noqa: F401
from app.models.job_source import JobSource  # noqa: F401
from app.modules.ingestion.scheduler import due_boards, schedule_next, update_reliability


engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(engine)


def test_due_boards_includes_never_synced():
    session = Session()
    board = CompanyBoard(
        id=uuid.uuid4(),
        company_name="Acme",
        provider="greenhouse",
        board_identifier="acme",
        is_active=True,
        next_sync_at=None,
    )
    session.add(board)
    session.commit()
    due = due_boards(session, limit=10)
    assert any(b.id == board.id for b in due)
    session.close()


def test_schedule_next_backoff_on_failure():
    board = CompanyBoard(
        id=uuid.uuid4(),
        company_name="Acme",
        provider="lever",
        board_identifier="acme",
        sync_interval_seconds=3600,
        consecutive_failures=3,
    )
    before = datetime.now(timezone.utc)
    schedule_next(board, ok=False)
    assert board.next_sync_at is not None
    assert board.next_sync_at > before
    # Failed sync should delay more than base interval
    delta = (board.next_sync_at - before).total_seconds()
    assert delta >= 3600


def test_reliability_moves_with_outcomes():
    board = CompanyBoard(
        id=uuid.uuid4(),
        company_name="Acme",
        provider="greenhouse",
        board_identifier="acme",
        reliability_score=70,
    )
    update_reliability(board, ok=True, jobs_fetched=12)
    assert board.reliability_score == 73
    assert board.last_jobs_fetched == 12
    update_reliability(board, ok=False, jobs_fetched=0)
    assert board.reliability_score == 65


def test_seed_registry_only_on_empty_db(monkeypatch):
    """Fresh prod DB gets the real registry (file must ship in the image); seeded DB is untouched."""
    from app.modules.ingestion import scheduler
    from hireasian_ingestion import registry

    assert registry.REGISTRY_PATH.exists()
    fresh = create_engine("sqlite+pysqlite:///:memory:", poolclass=StaticPool)
    Base.metadata.create_all(fresh)
    monkeypatch.setattr(scheduler, "make_engine", lambda: fresh)  # real unbound SessionLocal
    stats = scheduler.seed_registry_if_empty()
    assert stats and stats["active"] > 1000
    assert scheduler.seed_registry_if_empty() is None
