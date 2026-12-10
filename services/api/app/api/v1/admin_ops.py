from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.company_board import CompanyBoard
from app.models.employer import Organization
from app.models.ingestion_sync_run import IngestionSyncRun
from app.models.job import Job
from app.modules.account.purge import purge_due_candidates
from app.modules.ingestion.discovery import seed_verified_boards
from app.modules.ingestion.geo_backfill import backfill_geography, country_coverage
from app.modules.ingestion.scheduler import (
    enqueue_board_now,
    run_scheduler_tick,
    scheduler_enabled,
    sync_one_board,
)
from app.modules.ops_auth import require_ops_auth
from app.modules.search.jobs_index import COLLECTION, get_client, reindex_jobs, typesense_enabled
from app.platform.outbox import Outbox
from app.platform.outbox_poller import publish_pending_outbox
from app.platform.temporal_bridge import temporal_enabled, temporal_host
from hireasian_ingestion.sync import sync_all_active

router = APIRouter(tags=["ops"], dependencies=[Depends(require_ops_auth)])


class OutboxFlushOut(BaseModel):
    published: int


class PurgeOut(BaseModel):
    purged: int


class ReindexOut(BaseModel):
    indexed: int
    typesense: bool


class StackStatusOut(BaseModel):
    typesense_enabled: bool
    typesense_up: bool
    temporal_enabled: bool
    temporal_host: str


class IngestionMetricsOut(BaseModel):
    active_jobs: int
    quarantined_jobs: int
    expired_jobs: int
    boards_registered: int
    boards_active: int
    last_run: dict[str, Any] | None
    boards: list[dict[str, Any]]
    scheduler_enabled: bool = False
    typesense_collection: str | None = None


class SyncAllOut(BaseModel):
    boards_attempted: int
    boards_succeeded: int
    boards_failed: int
    jobs_fetched: int
    jobs_inserted: int
    jobs_updated: int
    duplicates_detected: int
    jobs_merged: int
    jobs_quarantined: int
    jobs_expired: int
    duration_ms: int | None
    sync_run_id: str | None


class BoardActionOut(BaseModel):
    id: UUID
    is_active: bool
    next_sync_at: str | None = None
    detail: str


class CoverageOut(BaseModel):
    verified_companies: int
    active_boards: int
    jobs_by_country: dict[str, int]
    jobs_by_provider: dict[str, int]
    jobs_by_workplace_type: dict[str, int]
    jobs_by_industry: dict[str, int]
    boards_with_successful_sync: int
    boards_with_failures: int
    active_jobs: int
    note: str


@router.post("/ops/organizations/{org_id}/verify")
def verify_organization(
    org_id: UUID,
    session: Session = Depends(get_session),
    status_value: str = Query(default="verified", pattern="^(verified|rejected|unverified|pending)$"),
    reviewer_notes: str | None = Query(default=None),
    reviewed_by: str = Query(default="ops"),
) -> dict[str, Any]:
    """Manual org verification — never granted by email domain alone."""
    from datetime import datetime, timezone

    from app.models.marketplace import OrganizationVerificationApplication
    from app.modules.marketplace.events import emit_marketplace_event
    from sqlalchemy import select

    org = session.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="Organization not found")
    org.verification_status = status_value
    org.verification_decided_at = datetime.now(timezone.utc)
    org.verification_notes = reviewer_notes or f"Set via ops to {status_value}"

    pending = session.scalars(
        select(OrganizationVerificationApplication)
        .where(
            OrganizationVerificationApplication.organization_id == org_id,
            OrganizationVerificationApplication.status == "pending",
        )
        .order_by(OrganizationVerificationApplication.created_at.desc())
    ).all()
    app_status = "approved" if status_value == "verified" else (
        "rejected" if status_value == "rejected" else "pending"
    )
    for app_row in pending:
        app_row.status = app_status
        app_row.reviewed_by = reviewed_by[:128]
        app_row.reviewed_at = org.verification_decided_at
        app_row.reviewer_notes = org.verification_notes

    if status_value == "verified":
        emit_marketplace_event(
            session,
            event_name="organization_verified",
            actor_type="ops",
            actor_id=reviewed_by,
            organization_id=org_id,
            idempotency_key=f"organization_verified:{org_id}:{org.verification_decided_at.isoformat()}",
            properties={"reviewer": reviewed_by},
        )
    session.commit()
    return {
        "id": str(org.id),
        "verification_status": org.verification_status,
        "verification_decided_at": org.verification_decided_at.isoformat(),
        "applications_updated": len(pending),
        "note": "Domain alone never proves ownership",
    }


@router.get("/ops/organizations/verification-queue")
def verification_queue(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Pending verification applications for ops review."""
    from app.models.marketplace import OrganizationVerificationApplication
    from sqlalchemy import select

    rows = session.scalars(
        select(OrganizationVerificationApplication)
        .where(OrganizationVerificationApplication.status == "pending")
        .order_by(OrganizationVerificationApplication.created_at.asc())
        .limit(100)
    ).all()
    return {
        "data": [
            {
                "id": str(r.id),
                "organization_id": str(r.organization_id),
                "legal_name": r.legal_name,
                "website": r.website,
                "claimed_domain": r.claimed_domain,
                "business_email_domain_match": r.business_email_domain_match,
                "headquarters": r.headquarters,
                "industry": r.industry,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "note": "domain_match is a signal only — never auto-approve",
            }
            for r in rows
        ],
        "meta": {"count": len(rows)},
    }


DELETION_REQUEST_STATUSES = frozenset({"pending", "processing", "approved", "rejected"})


class DeletionDecideIn(BaseModel):
    decision: str  # approve | reject
    reason: str
    reviewed_by: str = "ops"


class DeletionAssignIn(BaseModel):
    assigned_to: str


def _ops_deletion_out(row: Any, org: Organization | None = None) -> dict[str, Any]:
    return {
        "id": str(row.id),
        "organization_id": str(row.organization_id),
        "organization_name": org.name if org else None,
        "requested_by_user_id": str(row.requested_by_user_id),
        "status": row.status,
        "assigned_to": row.assigned_to,
        "reviewer_notes": row.reviewer_notes,
        "reviewed_by": row.reviewed_by,
        "reviewed_at": row.reviewed_at.isoformat() if row.reviewed_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "organization_deleted": False,
        "note": "Review/approval only — hard deletion is not executed by this console",
    }


@router.get("/ops/organizations/deletion-requests")
def list_deletion_requests(
    session: Session = Depends(get_session),
    status_filter: str | None = Query(default=None, alias="status"),
    organization_id: UUID | None = Query(default=None),
    created_from: datetime | None = Query(default=None),
    created_to: datetime | None = Query(default=None),
) -> dict[str, Any]:
    """Ops queue for organization deletion requests. Never returns other orgs' secrets."""
    from datetime import datetime, timezone

    from app.models.employer import OrganizationDeletionRequest
    from sqlalchemy import select

    q = select(OrganizationDeletionRequest)
    if status_filter:
        q = q.where(OrganizationDeletionRequest.status == status_filter.strip().lower())
    else:
        q = q.where(OrganizationDeletionRequest.status.in_(("pending", "processing")))
    if organization_id is not None:
        q = q.where(OrganizationDeletionRequest.organization_id == organization_id)
    if created_from is not None:
        q = q.where(OrganizationDeletionRequest.created_at >= created_from)
    if created_to is not None:
        q = q.where(OrganizationDeletionRequest.created_at <= created_to)
    rows = session.scalars(q.order_by(OrganizationDeletionRequest.created_at.asc()).limit(200)).all()
    org_ids = {r.organization_id for r in rows}
    orgs = {
        o.id: o
        for o in session.scalars(select(Organization).where(Organization.id.in_(org_ids))).all()
    } if org_ids else {}
    return {
        "data": [_ops_deletion_out(r, orgs.get(r.organization_id)) for r in rows],
        "meta": {"count": len(rows), "as_of": datetime.now(timezone.utc).isoformat()},
    }


@router.get("/ops/organizations/deletion-requests/{request_id}")
def get_deletion_request(
    request_id: UUID,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    from app.models.employer import OrganizationAuditLog, OrganizationDeletionRequest
    from sqlalchemy import select

    row = session.get(OrganizationDeletionRequest, request_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Deletion request not found")
    org = session.get(Organization, row.organization_id)
    history = session.scalars(
        select(OrganizationAuditLog)
        .where(
            OrganizationAuditLog.organization_id == row.organization_id,
            OrganizationAuditLog.entity_type.in_(
                ("organization_deletion_request", "organization")
            ),
            or_(
                OrganizationAuditLog.entity_id == str(row.id),
                OrganizationAuditLog.action.like("org.deletion%"),
            ),
        )
        .order_by(OrganizationAuditLog.created_at.desc())
        .limit(50)
    ).all()
    return {
        "data": _ops_deletion_out(row, org),
        "history": [
            {
                "id": str(h.id),
                "action": h.action,
                "actor_user_id": str(h.actor_user_id) if h.actor_user_id else None,
                "entity_type": h.entity_type,
                "entity_id": h.entity_id,
                "details": h.details,
                "created_at": h.created_at.isoformat() if h.created_at else None,
            }
            for h in history
        ],
        "note": "Hard delete is not available — approved requests remain pending operational purge policy",
    }


@router.post("/ops/organizations/deletion-requests/{request_id}/assign")
def assign_deletion_request(
    request_id: UUID,
    body: DeletionAssignIn,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    from app.models.employer import OrganizationDeletionRequest
    from app.modules.employer.audit import write_audit

    row = session.get(OrganizationDeletionRequest, request_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Deletion request not found")
    assignee = (body.assigned_to or "").strip()[:128]
    if not assignee:
        raise HTTPException(status_code=422, detail="assigned_to is required")
    row.assigned_to = assignee
    if row.status == "pending":
        row.status = "processing"
    write_audit(
        session,
        organization_id=row.organization_id,
        actor_user_id=None,
        action="org.deletion_assigned",
        entity_type="organization_deletion_request",
        entity_id=str(row.id),
        details={"assigned_to": assignee},
    )
    session.commit()
    session.refresh(row)
    org = session.get(Organization, row.organization_id)
    return {"data": _ops_deletion_out(row, org)}


@router.post("/ops/organizations/deletion-requests/{request_id}/decide")
def decide_deletion_request(
    request_id: UUID,
    body: DeletionDecideIn,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Approve or reject a deletion request. Does not execute hard deletion."""
    from datetime import datetime, timezone

    from app.models.employer import OrganizationDeletionRequest
    from app.modules.employer.audit import write_audit

    row = session.get(OrganizationDeletionRequest, request_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Deletion request not found")
    decision = (body.decision or "").strip().lower()
    reason = (body.reason or "").strip()
    if decision not in {"approve", "reject"}:
        raise HTTPException(status_code=422, detail="decision must be approve or reject")
    if len(reason) < 8:
        raise HTTPException(status_code=422, detail="Mandatory reason required (min 8 characters)")
    if row.status in {"approved", "rejected"}:
        raise HTTPException(status_code=422, detail=f"Request already {row.status}")

    now = datetime.now(timezone.utc)
    row.status = "approved" if decision == "approve" else "rejected"
    row.reviewer_notes = reason[:4000]
    row.reviewed_by = (body.reviewed_by or "ops").strip()[:128]
    row.reviewed_at = now
    write_audit(
        session,
        organization_id=row.organization_id,
        actor_user_id=None,
        action=f"org.deletion_{row.status}",
        entity_type="organization_deletion_request",
        entity_id=str(row.id),
        details={
            "decision": decision,
            "reason": reason[:500],
            "reviewed_by": row.reviewed_by,
            "organization_deleted": False,
        },
    )
    session.commit()
    session.refresh(row)
    org = session.get(Organization, row.organization_id)
    return {
        "data": _ops_deletion_out(row, org),
        "note": (
            "Approved for retention/ops follow-up only — no organization rows were deleted. "
            "Rejected requests remain on file with audit history."
        ),
    }


@router.get("/ops/outbox/stats")
def outbox_stats(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Pending vs published outbox rows — worker health signal."""
    rows = session.execute(
        select(Outbox.status, func.count()).group_by(Outbox.status)
    ).all()
    counts = {str(k or "unknown"): int(v) for k, v in rows}
    return {
        "data": {
            "by_status": counts,
            "pending": counts.get("pending", 0),
            "published": counts.get("published", 0),
            "failed": counts.get("failed", 0),
            "note": "Use worker heartbeat or /ops/outbox/flush for drain verification",
        }
    }


@router.post("/ops/outbox/flush", response_model=OutboxFlushOut)
def flush_outbox(session: Session = Depends(get_session)) -> OutboxFlushOut:
    """Dev/ops: publish pending outbox rows. Requires X-Ops-Token."""
    n = publish_pending_outbox(session)
    return OutboxFlushOut(published=n)


@router.post("/ops/accounts/purge-due", response_model=PurgeOut)
def purge_due_accounts(session: Session = Depends(get_session)) -> PurgeOut:
    """Hard-delete soft-deleted accounts past the 30-day window."""
    n = purge_due_candidates(session)
    return PurgeOut(purged=n)


@router.post("/ops/search/reindex", response_model=ReindexOut)
def reindex_search(session: Session = Depends(get_session)) -> ReindexOut:
    """Full reindex of active jobs into Typesense (no-op if Typesense is down)."""
    jobs = list(session.scalars(select(Job).where(Job.is_active.is_(True))).all())
    n = reindex_jobs(jobs)
    return ReindexOut(indexed=n, typesense=bool(get_client()))


@router.get("/ops/stack", response_model=StackStatusOut)
def stack_status() -> StackStatusOut:
    return StackStatusOut(
        typesense_enabled=typesense_enabled(),
        typesense_up=bool(get_client()),
        temporal_enabled=temporal_enabled(),
        temporal_host=temporal_host(),
    )


@router.get("/ops/ingestion/metrics", response_model=IngestionMetricsOut)
def ingestion_metrics(
    session: Session = Depends(get_session),
    limit_boards: int = Query(default=50, ge=1, le=500),
) -> IngestionMetricsOut:
    """Operational ingestion snapshot for admin dashboards."""
    active_jobs = session.scalar(
        select(func.count()).select_from(Job).where(Job.is_active.is_(True))
    ) or 0
    quarantined_jobs = session.scalar(
        select(func.count()).select_from(Job).where(Job.status == "quarantined")
    ) or 0
    expired_jobs = session.scalar(
        select(func.count()).select_from(Job).where(Job.status == "expired")
    ) or 0
    boards_registered = session.scalar(select(func.count()).select_from(CompanyBoard)) or 0
    boards_active = session.scalar(
        select(func.count()).select_from(CompanyBoard).where(CompanyBoard.is_active.is_(True))
    ) or 0

    last = session.scalar(
        select(IngestionSyncRun).order_by(IngestionSyncRun.started_at.desc()).limit(1)
    )
    last_run = None
    if last is not None:
        last_run = {
            "id": str(last.id),
            "run_type": last.run_type,
            "boards_attempted": last.boards_attempted,
            "boards_succeeded": last.boards_succeeded,
            "boards_failed": last.boards_failed,
            "jobs_fetched": last.jobs_fetched,
            "jobs_inserted": last.jobs_inserted,
            "jobs_updated": last.jobs_updated,
            "duplicates_detected": last.duplicates_detected,
            "jobs_merged": last.jobs_merged,
            "jobs_quarantined": last.jobs_quarantined,
            "jobs_expired": last.jobs_expired,
            "jobs_reactivated": last.jobs_reactivated,
            "invalid_urls": last.invalid_urls,
            "duration_ms": last.duration_ms,
            "started_at": last.started_at.isoformat() if last.started_at else None,
            "finished_at": last.finished_at.isoformat() if last.finished_at else None,
            "error_summary": last.error_summary,
        }

    board_rows = session.scalars(
        select(CompanyBoard).order_by(CompanyBoard.company_name.asc()).limit(limit_boards)
    ).all()
    boards = [
        {
            "id": str(b.id),
            "company_name": b.company_name,
            "provider": b.provider,
            "board_identifier": b.board_identifier,
            "is_active": b.is_active,
            "last_successful_sync_at": b.last_successful_sync_at.isoformat()
            if b.last_successful_sync_at
            else None,
            "consecutive_failures": b.consecutive_failures,
            "last_sync_error": b.last_sync_error,
        }
        for b in board_rows
    ]
    return IngestionMetricsOut(
        active_jobs=int(active_jobs),
        quarantined_jobs=int(quarantined_jobs),
        expired_jobs=int(expired_jobs),
        boards_registered=int(boards_registered),
        boards_active=int(boards_active),
        last_run=last_run,
        boards=boards,
        scheduler_enabled=scheduler_enabled(),
        typesense_collection=COLLECTION,
    )


class FreshnessSummaryOut(BaseModel):
    active_jobs: int
    buckets: dict[str, int]
    bucket_labels: dict[str, str]
    generated_at: str
    note: str


@router.get("/ops/ingestion/freshness-summary", response_model=FreshnessSummaryOut)
def ingestion_freshness_summary(session: Session = Depends(get_session)) -> FreshnessSummaryOut:
    """Age buckets for active jobs by ``fetched_at`` (M4 lab ops)."""
    now = datetime.now(timezone.utc)
    buckets = {
        "0_7d": 0,
        "8_30d": 0,
        "31_90d": 0,
        "91d_plus": 0,
        "unknown": 0,
    }
    labels = {
        "0_7d": "Fetched within 7 days",
        "8_30d": "Fetched 8–30 days ago",
        "31_90d": "Fetched 31–90 days ago",
        "91d_plus": "Fetched more than 90 days ago",
        "unknown": "Missing fetched_at",
    }
    fetched_times = session.scalars(
        select(Job.fetched_at).where(Job.is_active.is_(True))
    ).all()
    for fetched in fetched_times:
        if fetched is None:
            buckets["unknown"] += 1
            continue
        if fetched.tzinfo is None:
            fetched = fetched.replace(tzinfo=timezone.utc)
        age_days = max(0.0, (now - fetched).total_seconds() / 86400)
        if age_days <= 7:
            buckets["0_7d"] += 1
        elif age_days <= 30:
            buckets["8_30d"] += 1
        elif age_days <= 90:
            buckets["31_90d"] += 1
        else:
            buckets["91d_plus"] += 1
    total = sum(buckets.values())
    return FreshnessSummaryOut(
        active_jobs=total,
        buckets=buckets,
        bucket_labels=labels,
        generated_at=now.isoformat(),
        note="Based on fetched_at for is_active jobs — not employer posting date",
    )


@router.post("/ops/ingestion/sync-all", response_model=SyncAllOut)
def ingestion_sync_all(
    session: Session = Depends(get_session),
    provider: str | None = Query(default=None),
) -> SyncAllOut:
    """Manual full sync of active boards (isolates provider failures)."""
    run = sync_all_active(session, provider=provider, expire_missing=True, persist_metrics=True)
    return SyncAllOut(
        boards_attempted=run.boards_attempted,
        boards_succeeded=run.boards_succeeded,
        boards_failed=run.boards_failed,
        jobs_fetched=run.jobs_fetched,
        jobs_inserted=run.jobs_inserted,
        jobs_updated=run.jobs_updated,
        duplicates_detected=run.duplicates_detected,
        jobs_merged=run.jobs_merged,
        jobs_quarantined=run.jobs_quarantined,
        jobs_expired=run.jobs_expired,
        duration_ms=run.duration_ms,
        sync_run_id=str(run.sync_run_id) if run.sync_run_id else None,
    )


@router.post("/ops/ingestion/sync-board/{board_id}")
def ingestion_sync_board(board_id: UUID, session: Session = Depends(get_session)) -> dict[str, Any]:
    board = session.get(CompanyBoard, board_id)
    if board is None:
        raise HTTPException(status_code=404, detail="Board not found")
    # Release request session before threaded sync opens its own
    session.expunge(board)
    return sync_one_board(board_id)


@router.post("/ops/ingestion/tick")
def ingestion_tick() -> dict[str, Any]:
    """Run one scheduler tick (due boards only)."""
    return run_scheduler_tick()


@router.post("/ops/ingestion/boards/{board_id}/disable", response_model=BoardActionOut)
def disable_board(board_id: UUID, session: Session = Depends(get_session)) -> BoardActionOut:
    board = session.get(CompanyBoard, board_id)
    if board is None:
        raise HTTPException(status_code=404, detail="Board not found")
    board.is_active = False
    session.commit()
    return BoardActionOut(id=board.id, is_active=False, detail="disabled")


@router.post("/ops/ingestion/boards/{board_id}/enable", response_model=BoardActionOut)
def enable_board(board_id: UUID, session: Session = Depends(get_session)) -> BoardActionOut:
    board = session.get(CompanyBoard, board_id)
    if board is None:
        raise HTTPException(status_code=404, detail="Board not found")
    board.is_active = True
    enqueue_board_now(session, board)
    return BoardActionOut(
        id=board.id,
        is_active=True,
        next_sync_at=board.next_sync_at.isoformat() if board.next_sync_at else None,
        detail="enabled_and_queued",
    )


@router.post("/ops/ingestion/seed-verified-boards")
def seed_boards(
    session: Session = Depends(get_session),
    require_live: bool = Query(default=True),
) -> dict[str, Any]:
    """Register curated boards only after live ATS probe succeeds."""
    return seed_verified_boards(session, require_live=require_live)


@router.post("/ops/jobs/geo-backfill")
def jobs_geo_backfill(
    session: Session = Depends(get_session),
    only_unknown: bool = Query(default=True),
    limit: int | None = Query(default=None, ge=1, le=50000),
    reindex: bool = Query(default=True),
) -> dict[str, Any]:
    """Re-run geographic enrichment on canonical jobs (does not invent HQ locations)."""
    return backfill_geography(
        session, only_unknown=only_unknown, limit=limit, reindex=reindex
    )


@router.get("/ops/jobs/geo-coverage")
def jobs_geo_coverage(session: Session = Depends(get_session)) -> dict[str, Any]:
    return {"active_by_country": country_coverage(session)}


@router.get("/ops/marketplace/corridor-inventory")
def corridor_inventory(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Pakistan→GCC pilot inventory — honest unknowns; no invented locations."""
    from app.models.employer import Organization

    active = Job.is_active.is_(True)
    total_active = int(session.scalar(select(func.count()).select_from(Job).where(active)) or 0)
    employer_active = int(
        session.scalar(
            select(func.count()).select_from(Job).where(active, Job.ownership == "employer")
        )
        or 0
    )
    sourced_active = int(
        session.scalar(
            select(func.count()).select_from(Job).where(active, Job.ownership == "sourced")
        )
        or 0
    )
    missing_salary = int(
        session.scalar(
            select(func.count())
            .select_from(Job)
            .where(active, Job.salary_min.is_(None), Job.salary_max.is_(None))
        )
        or 0
    )
    missing_location = int(
        session.scalar(
            select(func.count())
            .select_from(Job)
            .where(active, (Job.location.is_(None)) | (Job.location == ""))
        )
        or 0
    )
    unknown_country = int(
        session.scalar(
            select(func.count())
            .select_from(Job)
            .where(active, (Job.country_code.is_(None)) | (Job.country_code == ""))
        )
        or 0
    )
    verified_orgs = int(
        session.scalar(
            select(func.count())
            .select_from(Organization)
            .where(Organization.verification_status == "verified")
        )
        or 0
    )

    def _corridor(code: str, *location_likes: str) -> int:
        clauses = [Job.country_code == code]
        for like in location_likes:
            clauses.append(Job.location.ilike(like))
        from sqlalchemy import or_

        return int(
            session.scalar(select(func.count()).select_from(Job).where(active, or_(*clauses))) or 0
        )

    corridor = {
        "PK": _corridor("PK", "%pakistan%", "%karachi%", "%lahore%", "%islamabad%"),
        "AE": _corridor("AE", "%uae%", "%dubai%", "%abu dhabi%"),
        "SA": _corridor("SA", "%saudi%", "%riyadh%", "%jeddah%"),
        "QA": _corridor("QA", "%qatar%", "%doha%"),
        "SG": _corridor("SG", "%singapore%"),
        "MY": _corridor("MY", "%malaysia%", "%kuala%"),
        "IN": _corridor("IN", "%india%", "%bangalore%", "%bengaluru%", "%mumbai%"),
        "PH": _corridor("PH", "%philippines%", "%manila%"),
    }
    by_source = {
        str(k or "unknown"): int(c)
        for k, c in session.execute(
            select(Job.source, func.count()).where(active).group_by(Job.source)
        ).all()
    }
    by_workplace = {
        str(k or "unknown"): int(c)
        for k, c in session.execute(
            select(Job.workplace_type, func.count()).where(active).group_by(Job.workplace_type)
        ).all()
    }
    gaps = [code for code, n in corridor.items() if n == 0]
    return {
        "data": {
            "active_jobs_total": total_active,
            "active_jobs_sourced": sourced_active,
            "active_jobs_employer_owned": employer_active,
            "verified_organizations": verified_orgs,
            "missing_salary_active": missing_salary,
            "missing_location_active": missing_location,
            "unknown_country_code_active": unknown_country,
            "corridor_active_jobs": corridor,
            "jobs_by_source": by_source,
            "jobs_by_workplace_type": by_workplace,
            "priority_supply_gaps": gaps,
        },
        "note": (
            "Aggregated sourced jobs ≠ employer-owned pilot supply. "
            "Unknown locations stay unknown — HQ is never invented."
        ),
    }


@router.get("/ops/ingestion/coverage", response_model=CoverageOut)
def ingestion_coverage(session: Session = Depends(get_session)) -> CoverageOut:
    """Market coverage snapshot — board counts ≠ job supply."""
    active_jobs = int(
        session.scalar(select(func.count()).select_from(Job).where(Job.is_active.is_(True))) or 0
    )
    verified_companies = int(
        session.scalar(
            select(func.count(func.distinct(CompanyBoard.company_name))).where(
                CompanyBoard.verification_status == "verified"
            )
        )
        or 0
    )
    active_boards = int(
        session.scalar(
            select(func.count()).select_from(CompanyBoard).where(CompanyBoard.is_active.is_(True))
        )
        or 0
    )
    boards_ok = int(
        session.scalar(
            select(func.count())
            .select_from(CompanyBoard)
            .where(
                CompanyBoard.is_active.is_(True),
                CompanyBoard.last_successful_sync_at.is_not(None),
            )
        )
        or 0
    )
    boards_fail = int(
        session.scalar(
            select(func.count())
            .select_from(CompanyBoard)
            .where(CompanyBoard.consecutive_failures > 0)
        )
        or 0
    )

    def _group(column) -> dict[str, int]:
        rows = session.execute(
            select(column, func.count())
            .where(Job.is_active.is_(True))
            .group_by(column)
        ).all()
        out: dict[str, int] = {}
        for key, count in rows:
            label = key if key else "unknown"
            out[str(label)] = int(count)
        return out

    return CoverageOut(
        verified_companies=verified_companies,
        active_boards=active_boards,
        jobs_by_country=_group(Job.country_code),
        jobs_by_provider=_group(Job.source),
        jobs_by_workplace_type=_group(Job.workplace_type),
        jobs_by_industry=_group(Job.company_industry),
        boards_with_successful_sync=boards_ok,
        boards_with_failures=boards_fail,
        active_jobs=active_jobs,
        note="Board count is not job supply. Prefer active_jobs and jobs_by_*.",
    )


@router.get("/ops/autonomous-apply/outcomes")
def autonomous_apply_outcomes(session: Session = Depends(get_session)) -> dict[str, Any]:
    """The number that matters: of autonomous attempts, how many the employer confirmed, per site."""
    summary = outcome_summary(outcome_rows(session))
    return {"data": {**summary, "alerts": low_sent_rate_alerts(summary)}}


def outcome_rows(session: Session, since: datetime | None = None):
    from app.models.application import Application

    q = (
        select(Job.source, Application.status, func.count())
        .join(Job, Job.id == Application.job_id)
        .where(Application.application_mode == "autonomous")
        .group_by(Job.source, Application.status)
    )
    if since is not None:
        q = q.where(Application.updated_at >= since)
    return session.execute(q).all()


# ponytail: one floor for every site; per-site floors once sites settle at very different rates.
SENT_RATE_FLOOR = 0.3


def low_sent_rate_alerts(summary: dict[str, Any], floor: float = SENT_RATE_FLOOR, min_finished: int = 10) -> list[dict[str, Any]]:
    """Sites whose employer-confirmed rate fell below the floor, once there are enough finished attempts to judge."""
    out = []
    for source, b in summary["by_source"].items():
        finished = b["sent"] + b["handed_off"] + b["other"]
        if finished >= min_finished and b["sent_rate"] is not None and b["sent_rate"] < floor:
            out.append({"source": source, "sent_rate": b["sent_rate"], "finished": finished})
    return out


_SENT = {"applied"}
_HANDED_OFF = {"requires_human", "blocked_by_provider", "needs_candidate_review"}
_IN_FLIGHT = {"queued", "preparing", "ready", "submitting", "submitted_unconfirmed", "submission_unknown"}


def outcome_summary(rows) -> dict[str, Any]:
    """rows: (source, status, count). Rates are over finished attempts only (in-flight excluded)."""
    by_source: dict[str, dict[str, int]] = {}
    for source, status, count in rows:
        b = by_source.setdefault(source or "unknown", {"sent": 0, "handed_off": 0, "in_flight": 0, "other": 0})
        key = "sent" if status in _SENT else "handed_off" if status in _HANDED_OFF else "in_flight" if status in _IN_FLIGHT else "other"
        b[key] += int(count)
    for b in by_source.values():
        done = b["sent"] + b["handed_off"] + b["other"]
        b["sent_rate"] = round(b["sent"] / done, 3) if done else None
    total = {k: sum(b[k] for b in by_source.values()) for k in ("sent", "handed_off", "in_flight", "other")}
    done = total["sent"] + total["handed_off"] + total["other"]
    total["sent_rate"] = round(total["sent"] / done, 3) if done else None
    return {"total": total, "by_source": by_source}
