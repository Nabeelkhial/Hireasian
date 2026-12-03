"""Deterministic refresh-token concurrency tests against real Postgres.

SQLite does not honor SELECT FOR UPDATE the same way; these tests require
DATABASE_URL pointing at Compose Postgres (default local URL).
"""

from __future__ import annotations

import os
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import Session, sessionmaker

os.environ.setdefault("TYPESENSE_ENABLED", "0")
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")

from app.auth import hash_password
from app.models.candidate import Candidate
from app.models.refresh_session import RefreshSession
from app.modules.account.refresh import (
    _hash,
    issue_refresh_session,
    rotate_refresh_token,
)

DEFAULT_PG = "postgresql+psycopg://hireasian:hireasian@127.0.0.1:5432/hireasian"


def _pg_url() -> str:
    return os.getenv("PHASE20_DATABASE_URL") or os.getenv("DATABASE_URL") or DEFAULT_PG


def _postgres_available() -> bool:
    url = _pg_url()
    if "sqlite" in url:
        return False
    try:
        eng = create_engine(url, pool_pre_ping=True)
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
            # FOR UPDATE is meaningful on Postgres
            dialect = conn.dialect.name
        eng.dispose()
        return dialect == "postgresql"
    except Exception:
        return False


pytestmark = pytest.mark.skipif(
    not _postgres_available(),
    reason="Postgres required for FOR UPDATE concurrency tests",
)


@pytest.fixture()
def pg_engine():
    eng = create_engine(_pg_url(), pool_pre_ping=True, pool_size=5)
    yield eng
    eng.dispose()


@pytest.fixture()
def SessionFactory(pg_engine):
    return sessionmaker(bind=pg_engine, autoflush=False, autocommit=False, class_=Session)


def _make_candidate_and_refresh(SessionFactory) -> tuple[uuid.UUID, str, uuid.UUID]:
    """Insert an isolated candidate + active refresh session. Returns (cand_id, raw, family_id)."""
    session = SessionFactory()
    try:
        email = f"p20-conc-{uuid.uuid4().hex[:12]}@example.com"
        cand = Candidate(
            id=uuid.uuid4(),
            email=email,
            password_hash=hash_password("password1"),
            first="P20",
            last="Conc",
            auth_sub=str(uuid.uuid4()),
        )
        session.add(cand)
        session.flush()
        raw, row = issue_refresh_session(
            session, subject_type="candidate", subject_id=cand.id
        )
        session.commit()
        return cand.id, raw, row.family_id
    finally:
        session.close()


def _count_active_in_family(SessionFactory, family_id: uuid.UUID) -> int:
    session = SessionFactory()
    try:
        return int(
            session.scalar(
                select(func.count())
                .select_from(RefreshSession)
                .where(
                    RefreshSession.family_id == family_id,
                    RefreshSession.revoked_at.is_(None),
                )
            )
            or 0
        )
    finally:
        session.close()


def test_isolation_level_read_committed(pg_engine):
    with pg_engine.connect() as conn:
        level = conn.execute(text("SHOW transaction_isolation")).scalar()
    assert level == "read committed"


def test_sequential_refresh_still_works(SessionFactory):
    _, raw, family_id = _make_candidate_and_refresh(SessionFactory)
    session = SessionFactory()
    try:
        new_raw, new_row = rotate_refresh_token(session, raw)
        session.commit()
    finally:
        session.close()

    assert new_raw != raw
    assert _count_active_in_family(SessionFactory, family_id) == 1

    # Original cannot be reused
    session = SessionFactory()
    try:
        with pytest.raises(ValueError, match="refresh_reuse"):
            rotate_refresh_token(session, raw)
        session.rollback()
    finally:
        session.close()

    # Replacement works
    session = SessionFactory()
    try:
        newer, _ = rotate_refresh_token(session, new_raw)
        session.commit()
        assert newer != new_raw
    finally:
        session.close()


def test_two_sessions_barrier_exactly_one_success(SessionFactory):
    """Two independent sessions overlap on the same token via Barrier."""
    _, raw, family_id = _make_candidate_and_refresh(SessionFactory)
    barrier = threading.Barrier(2, timeout=10)
    outcomes: list[tuple[str, str | None]] = []
    lock = threading.Lock()

    def worker() -> None:
        session = SessionFactory()
        try:
            barrier.wait()
            try:
                new_raw, _ = rotate_refresh_token(session, raw)
                session.commit()
                with lock:
                    outcomes.append(("ok", new_raw))
            except ValueError as exc:
                session.rollback()
                with lock:
                    outcomes.append(("err", str(exc)))
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        futs = [pool.submit(worker), pool.submit(worker)]
        for f in futs:
            f.result(timeout=30)

    oks = [o for o in outcomes if o[0] == "ok"]
    errs = [o for o in outcomes if o[0] == "err"]
    assert len(outcomes) == 2
    assert len(oks) == 1, f"expected exactly one success, got {outcomes}"
    assert len(errs) == 1
    assert errs[0][1] == "refresh_reuse"

    replacement = oks[0][1]
    assert replacement
    assert replacement != raw
    # Concurrent losers must not cascade-revoke the winner's replacement
    assert _count_active_in_family(SessionFactory, family_id) == 1

    # Original still unusable
    session = SessionFactory()
    try:
        with pytest.raises(ValueError, match="refresh_reuse"):
            rotate_refresh_token(session, raw)
        session.rollback()
    finally:
        session.close()

    # Replacement still usable after the race
    session = SessionFactory()
    try:
        again, _ = rotate_refresh_token(session, replacement)
        session.commit()
        assert again != replacement
    finally:
        session.close()


def test_five_way_barrier_exactly_one_success(SessionFactory):
    _, raw, family_id = _make_candidate_and_refresh(SessionFactory)
    n = 5
    barrier = threading.Barrier(n, timeout=15)
    outcomes: list[str] = []
    lock = threading.Lock()

    def worker() -> None:
        session = SessionFactory()
        try:
            barrier.wait()
            try:
                rotate_refresh_token(session, raw)
                session.commit()
                with lock:
                    outcomes.append("ok")
            except ValueError as exc:
                session.rollback()
                with lock:
                    outcomes.append(str(exc))
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=n) as pool:
        futs = [pool.submit(worker) for _ in range(n)]
        for f in futs:
            f.result(timeout=45)

    assert outcomes.count("ok") == 1, outcomes
    assert len(outcomes) == n
    assert all(o == "ok" or o == "refresh_reuse" for o in outcomes)
    assert _count_active_in_family(SessionFactory, family_id) == 1


def test_token_hash_lookup_unique(SessionFactory):
    _, raw, _ = _make_candidate_and_refresh(SessionFactory)
    session = SessionFactory()
    try:
        rows = list(
            session.scalars(
                select(RefreshSession).where(RefreshSession.token_hash == _hash(raw))
            )
        )
        assert len(rows) == 1
        assert rows[0].revoked_at is None
    finally:
        session.close()
