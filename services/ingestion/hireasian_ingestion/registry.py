from __future__ import annotations

import csv
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.company_board import CompanyBoard


@dataclass(frozen=True)
class RegisterBoardInput:
    company_name: str
    provider: str
    board_identifier: str
    website: str | None = None
    careers_page: str | None = None
    industry: str | None = None
    company_location: str | None = None
    countries_hiring: list[str] | None = None
    verification_status: str = "unverified"
    is_active: bool = True
    metadata_json: dict[str, Any] | None = None


def register_board(session: Session, data: RegisterBoardInput) -> tuple[CompanyBoard, bool]:
    """Insert or return existing board. Returns (board, created)."""
    provider = data.provider.strip().lower()
    board_id = data.board_identifier.strip()
    existing = session.scalar(
        select(CompanyBoard).where(
            CompanyBoard.provider == provider,
            CompanyBoard.board_identifier == board_id,
        )
    )
    if existing is not None:
        return existing, False

    board = CompanyBoard(
        id=uuid.uuid4(),
        company_name=data.company_name.strip(),
        website=data.website,
        careers_page=data.careers_page,
        provider=provider,
        board_identifier=board_id,
        industry=data.industry,
        company_location=data.company_location,
        countries_hiring=data.countries_hiring,
        verification_status=data.verification_status,
        is_active=data.is_active,
        last_discovery_at=datetime.now(timezone.utc),
        metadata_json=data.metadata_json or {},
    )
    session.add(board)
    session.commit()
    session.refresh(board)
    return board, True


def list_active_boards(session: Session, *, provider: str | None = None) -> list[CompanyBoard]:
    stmt = select(CompanyBoard).where(CompanyBoard.is_active.is_(True))
    if provider:
        stmt = stmt.where(CompanyBoard.provider == provider.strip().lower())
    return list(session.scalars(stmt).all())


def get_board(session: Session, board_uuid: uuid.UUID) -> CompanyBoard | None:
    return session.get(CompanyBoard, board_uuid)


def find_board(session: Session, provider: str, board_identifier: str) -> CompanyBoard | None:
    return session.scalar(
        select(CompanyBoard).where(
            CompanyBoard.provider == provider.strip().lower(),
            CompanyBoard.board_identifier == board_identifier.strip(),
        )
    )


def mark_sync_attempt(session: Session, board: CompanyBoard) -> None:
    board.last_sync_attempt_at = datetime.now(timezone.utc)
    session.add(board)
    session.commit()


def mark_sync_success(session: Session, board: CompanyBoard) -> None:
    now = datetime.now(timezone.utc)
    board.last_sync_attempt_at = now
    board.last_successful_sync_at = now
    board.last_sync_error = None
    board.consecutive_failures = 0
    session.add(board)
    session.commit()


def mark_sync_failure(session: Session, board: CompanyBoard, error: str) -> None:
    board.last_sync_attempt_at = datetime.now(timezone.utc)
    board.last_sync_error = error[:4000]
    board.consecutive_failures = int(board.consecutive_failures or 0) + 1
    session.add(board)
    session.commit()


REGISTRY_PATH = Path(__file__).resolve().parents[1] / "data" / "career_ops_registry" / "boards.ndjson.gz"
REGISTRY_SOURCE = "career-ops-registry"
# Providers with a native adapter. Greenhouse/Lever adapters read only the US host, so their
# `@eu` boards wait; Personio reads `slug@com` itself.
REGISTRY_SCHEDULABLE = frozenset({
    "greenhouse", "lever", "ashby", "smartrecruiters", "workday", "personio", "workable",
    "recruitee", "breezy", "pinpoint", "rippling", "teamtailor", "jazzhr",
})
_REGION_AWARE = frozenset({"personio", "greenhouse", "lever"})


def import_registry(
    session: Session,
    path: Path = REGISTRY_PATH,
    *,
    activate: bool = False,
    batch_size: int = 2000,
) -> dict[str, int]:
    """Bulk-load the vendored career-ops employer registry (CC BY 4.0) as CompanyBoard rows.

    Existing (provider, board_identifier) rows are left untouched. With ``activate``, boards on a
    provider we have a native adapter for are made active, with first syncs spread over their
    interval so the scheduler isn't hit by one burst.
    """
    import gzip
    import json
    import random

    existing = set(session.execute(select(CompanyBoard.provider, CompanyBoard.board_identifier)).all())
    now = datetime.now(timezone.utc)
    stats = {"created": 0, "skipped": 0, "invalid": 0, "active": 0}
    pending: list[CompanyBoard] = []

    with gzip.open(path, "rt", encoding="utf-8") as fh:
        for line in fh:
            try:
                row = json.loads(line)
                provider = str(row["ats"]).strip().lower()
                region = row.get("region")
                board_id = str(row["board"]).strip()
                name = str(row["name"]).strip()[:256]
            except (ValueError, KeyError, TypeError):
                stats["invalid"] += 1
                continue
            if not (provider and board_id and name) or row.get("retired"):
                stats["invalid"] += 1
                continue
            if region and region != "us":
                # ponytail: region in the key keeps EU/US twins apart; adapters learn regions later.
                board_id = f"{board_id}@{region}"
            key = (provider, board_id)
            if key in existing:
                stats["skipped"] += 1
                continue
            existing.add(key)

            schedulable = (
                activate
                and provider in REGISTRY_SCHEDULABLE
                and ("@" not in board_id or provider in _REGION_AWARE)
            )
            board = CompanyBoard(
                id=uuid.uuid4(),
                company_name=name,
                website=row.get("website"),
                careers_page=row.get("careers_url"),
                provider=provider,
                board_identifier=board_id,
                countries_hiring=row.get("countries") or None,
                verification_status="unverified",
                is_active=schedulable,
                discovery_source=REGISTRY_SOURCE,
                last_discovery_at=now,
                metadata_json={
                    k: row[k]
                    for k in ("source", "contribution", "added", "region", "workday_host", "own_domain_mark")
                    if k in row
                },
            )
            if schedulable:
                board.next_sync_at = now + timedelta(seconds=random.randint(0, board.sync_interval_seconds or 3600))
                stats["active"] += 1
            pending.append(board)
            stats["created"] += 1
            if len(pending) >= batch_size:
                session.add_all(pending)
                session.commit()
                pending.clear()

    if pending:
        session.add_all(pending)
        session.commit()
    return stats


def schedule_unscheduled_registry_boards(session: Session) -> int:
    """Schedule registry boards whose provider gained an importer after they were loaded.

    Only boards never scheduled and never attempted are touched, so a board the scheduler has
    already worked on (or given up on) stays as it is. First syncs are spread over an hour.
    """
    import random

    now = datetime.now(timezone.utc)
    rows = session.scalars(
        select(CompanyBoard).where(
            CompanyBoard.discovery_source == REGISTRY_SOURCE,
            CompanyBoard.provider.in_(REGISTRY_SCHEDULABLE),
            CompanyBoard.next_sync_at.is_(None),
            CompanyBoard.last_sync_attempt_at.is_(None),
        )
    ).all()
    count = 0
    for board in rows:
        provider, region = board.provider, board.board_identifier.partition("@")[2]
        if region and provider not in _REGION_AWARE:
            continue
        board.is_active = True  # import left it off because its provider had no importer then
        board.next_sync_at = now + timedelta(seconds=random.randint(0, board.sync_interval_seconds or 3600))
        count += 1
    session.commit()
    return count


def import_boards_csv(session: Session, path: Path) -> dict[str, int]:
    """
    CSV columns: company_name,provider,board_identifier[,website,careers_page,industry,company_location,countries_hiring]
    countries_hiring is pipe-separated.
    """
    created = 0
    skipped = 0
    errors = 0
    with path.open(newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            try:
                countries = row.get("countries_hiring") or ""
                countries_list = [c.strip() for c in countries.split("|") if c.strip()] or None
                _, was_created = register_board(
                    session,
                    RegisterBoardInput(
                        company_name=row["company_name"],
                        provider=row["provider"],
                        board_identifier=row["board_identifier"],
                        website=row.get("website") or None,
                        careers_page=row.get("careers_page") or None,
                        industry=row.get("industry") or None,
                        company_location=row.get("company_location") or None,
                        countries_hiring=countries_list,
                    ),
                )
                if was_created:
                    created += 1
                else:
                    skipped += 1
            except Exception:
                errors += 1
    return {"created": created, "skipped": skipped, "errors": errors}
