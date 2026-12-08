from __future__ import annotations

import logging
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard
from app.models.ingestion_sync_run import IngestionSyncRun
from app.models.job import Job
from hireasian_ingestion.adapters import BoardRef, get_adapter
from hireasian_ingestion.normalize import with_board
from hireasian_ingestion.registry import (
    list_active_boards,
    mark_sync_failure,
    mark_sync_success,
)
from hireasian_ingestion.upsert import UpsertResult, upsert_jobs

logger = logging.getLogger(__name__)


@dataclass
class BoardSyncResult:
    board_id: uuid.UUID
    provider: str
    company_name: str
    ok: bool
    jobs_fetched: int = 0
    upsert: UpsertResult | None = None
    error: str | None = None
    duration_ms: int | None = None
    unchanged: bool = False


def jobs_digest(jobs) -> str:
    """Fingerprint of a board's job set; equal digests mean nothing to write."""
    import hashlib

    from hireasian_ingestion.enrichment import EXTRACTION_VERSION

    # Extraction version is part of the digest so a parser change re-enriches every board once.
    material = EXTRACTION_VERSION + "\n" + "\n".join(
        sorted(f"{j.external_id}:{j.content_hash}" for j in jobs)
    )
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


@dataclass
class SyncRunResult:
    boards_attempted: int = 0
    boards_succeeded: int = 0
    boards_failed: int = 0
    jobs_fetched: int = 0
    jobs_inserted: int = 0
    jobs_updated: int = 0
    jobs_skipped: int = 0
    duplicates_detected: int = 0
    jobs_merged: int = 0
    jobs_quarantined: int = 0
    jobs_expired: int = 0
    jobs_reactivated: int = 0
    invalid_urls: int = 0
    duration_ms: int | None = None
    sync_run_id: uuid.UUID | None = None
    results: list[BoardSyncResult] = field(default_factory=list)


def sync_board(
    session: Session,
    board: CompanyBoard,
    *,
    expire_missing: bool = True,
    miss_threshold: int = 3,
) -> BoardSyncResult:
    """Sync one board. Never raises — failures are recorded on the board row."""
    ref = BoardRef(
        provider=board.provider,
        board_identifier=board.board_identifier,
        company_name=board.company_name,
        careers_page=board.careers_page,
    )
    started = time.perf_counter()
    try:
        adapter = get_adapter(board.provider)
        jobs = adapter.fetch_normalized(ref)
        jobs = [with_board(j, board.id) for j in jobs]
        digest = jobs_digest(jobs)
        if digest == (board.metadata_json or {}).get("jobs_digest"):
            # ponytail: same job set as last sync -> skip the per-job upsert (most 15-min checks);
            # one UPDATE keeps "last confirmed live" fresh for ranking. Typesense fetched_at lags.
            now = datetime.now(timezone.utc)
            session.execute(
                update(Job)
                .where(Job.company_board_id == board.id, Job.is_active.is_(True))
                .values(last_seen_at=now, fetched_at=now)
            )
            mark_sync_success(session, board)
            return BoardSyncResult(
                board_id=board.id,
                provider=board.provider,
                company_name=board.company_name,
                ok=True,
                jobs_fetched=len(jobs),
                duration_ms=int((time.perf_counter() - started) * 1000),
                unchanged=True,
            )
        result = upsert_jobs(
            session,
            jobs,
            expire_missing_for_board=board.id if expire_missing else None,
            miss_threshold=miss_threshold,
        )
        board.metadata_json = {**(board.metadata_json or {}), "jobs_digest": digest}
        mark_sync_success(session, board)
        duration_ms = int((time.perf_counter() - started) * 1000)
        logger.info(
            "board_sync_ok provider=%s board=%s fetched=%s inserted=%s updated=%s "
            "merged=%s quarantined=%s expired=%s duration_ms=%s",
            board.provider,
            board.board_identifier,
            len(jobs),
            result.inserted,
            result.updated,
            result.jobs_merged,
            result.quarantined,
            result.expired,
            duration_ms,
        )
        return BoardSyncResult(
            board_id=board.id,
            provider=board.provider,
            company_name=board.company_name,
            ok=True,
            jobs_fetched=len(jobs),
            upsert=result,
            duration_ms=duration_ms,
        )
    except Exception as exc:  # noqa: BLE001 — isolation by design
        mark_sync_failure(session, board, str(exc))
        duration_ms = int((time.perf_counter() - started) * 1000)
        logger.warning(
            "board_sync_fail provider=%s board=%s error=%s duration_ms=%s",
            board.provider,
            board.board_identifier,
            exc,
            duration_ms,
        )
        return BoardSyncResult(
            board_id=board.id,
            provider=board.provider,
            company_name=board.company_name,
            ok=False,
            error=str(exc),
            duration_ms=duration_ms,
        )


def sync_all_active(
    session: Session,
    *,
    provider: str | None = None,
    expire_missing: bool = True,
    persist_metrics: bool = True,
) -> SyncRunResult:
    """Sync every active board. One failure does not stop others."""
    run = SyncRunResult()
    started = time.perf_counter()
    started_at = datetime.now(timezone.utc)
    boards = list_active_boards(session, provider=provider)
    errors: list[str] = []

    for board in boards:
        run.boards_attempted += 1
        outcome = sync_board(session, board, expire_missing=expire_missing)
        run.results.append(outcome)
        if outcome.ok:
            run.boards_succeeded += 1
            if outcome.upsert:
                u = outcome.upsert
                run.jobs_fetched += outcome.jobs_fetched
                run.jobs_inserted += u.inserted
                run.jobs_updated += u.updated
                run.jobs_skipped += u.skipped
                run.duplicates_detected += u.duplicates_detected
                run.jobs_merged += u.jobs_merged
                run.jobs_quarantined += u.quarantined
                run.jobs_expired += u.expired
                run.jobs_reactivated += u.reactivated
                run.invalid_urls += u.invalid_urls
        else:
            run.boards_failed += 1
            if outcome.error:
                errors.append(f"{outcome.provider}/{outcome.company_name}: {outcome.error}")

    run.duration_ms = int((time.perf_counter() - started) * 1000)

    if persist_metrics and session is not None:
        row = IngestionSyncRun(
            id=uuid.uuid4(),
            run_type="sync_all",
            provider_filter=provider,
            boards_attempted=run.boards_attempted,
            boards_succeeded=run.boards_succeeded,
            boards_failed=run.boards_failed,
            jobs_fetched=run.jobs_fetched,
            jobs_inserted=run.jobs_inserted,
            jobs_updated=run.jobs_updated,
            jobs_skipped=run.jobs_skipped,
            duplicates_detected=run.duplicates_detected,
            jobs_merged=run.jobs_merged,
            jobs_quarantined=run.jobs_quarantined,
            jobs_expired=run.jobs_expired,
            jobs_reactivated=run.jobs_reactivated,
            invalid_urls=run.invalid_urls,
            duration_ms=run.duration_ms,
            error_summary="; ".join(errors)[:4000] if errors else None,
            details={
                "boards": [
                    {
                        "id": str(r.board_id),
                        "provider": r.provider,
                        "company": r.company_name,
                        "ok": r.ok,
                        "fetched": r.jobs_fetched,
                        "error": r.error,
                        "duration_ms": r.duration_ms,
                    }
                    for r in run.results
                ]
            },
            started_at=started_at,
            finished_at=datetime.now(timezone.utc),
        )
        session.add(row)
        session.commit()
        run.sync_run_id = row.id

    return run
