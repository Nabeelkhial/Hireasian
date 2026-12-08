from __future__ import annotations

import argparse
import json
import sys
import uuid
from pathlib import Path

from sqlalchemy.orm import Session

from app.db import make_engine
from app.models.company_board import CompanyBoard
from app.models.job import Base
from hireasian_ingestion.greenhouse import fetch_greenhouse_board
from hireasian_ingestion.normalize import parse_greenhouse_board
from hireasian_ingestion.registry import (
    RegisterBoardInput,
    find_board,
    import_boards_csv,
    import_registry,
    register_board,
)
from hireasian_ingestion.sync import sync_all_active, sync_board
from hireasian_ingestion.upsert import upsert_jobs

DEFAULT_FIXTURE = (
    Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "greenhouse_board.json"
)


def _session(database_url: str | None) -> Session:
    engine = make_engine(database_url) if database_url else make_engine()
    Base.metadata.create_all(engine)
    return Session(engine)


def _upsert_payload(
    *,
    payload: dict,
    company_name: str,
    board_token: str,
    database_url: str | None,
    label: str,
) -> None:
    jobs = parse_greenhouse_board(
        payload, board_token=board_token, company_name=company_name
    )
    with _session(database_url) as session:
        result = upsert_jobs(session, jobs)
    print(
        f"{label} board={board_token} company={company_name} "
        f"jobs={len(jobs)} inserted={result.inserted} "
        f"updated={result.updated} skipped={result.skipped}"
    )


def seed_fixture(
    *,
    fixture_path: Path,
    company_name: str,
    board_token: str,
    database_url: str | None,
) -> None:
    payload = json.loads(fixture_path.read_text())
    _upsert_payload(
        payload=payload,
        company_name=company_name,
        board_token=board_token,
        database_url=database_url,
        label="seeded fixture",
    )


def fetch_board(
    *,
    board_token: str,
    company_name: str,
    database_url: str | None,
) -> None:
    payload = fetch_greenhouse_board(board_token)
    _upsert_payload(
        payload=payload,
        company_name=company_name,
        board_token=board_token,
        database_url=database_url,
        label="fetched live",
    )


def cmd_register(args: argparse.Namespace) -> int:
    with _session(args.database_url) as session:
        board, created = register_board(
            session,
            RegisterBoardInput(
                company_name=args.company,
                provider=args.provider,
                board_identifier=args.board,
                website=args.website,
                careers_page=args.careers_page,
                industry=args.industry,
                company_location=args.location,
                countries_hiring=[c.strip() for c in (args.countries or "").split("|") if c.strip()]
                or None,
            ),
        )
    status = "created" if created else "exists"
    print(
        f"{status} id={board.id} provider={board.provider} "
        f"board={board.board_identifier} company={board.company_name}"
    )
    return 0


def cmd_import_csv(args: argparse.Namespace) -> int:
    with _session(args.database_url) as session:
        stats = import_boards_csv(session, args.csv)
    print(
        f"import created={stats['created']} skipped={stats['skipped']} "
        f"errors={stats['errors']}"
    )
    return 0 if stats["errors"] == 0 else 1


def cmd_import_registry(args: argparse.Namespace) -> int:
    with _session(args.database_url) as session:
        stats = import_registry(session, activate=args.activate)
    print(
        f"registry created={stats['created']} skipped={stats['skipped']} "
        f"invalid={stats['invalid']} active={stats['active']}"
    )
    return 0


def cmd_sync_board(args: argparse.Namespace) -> int:
    with _session(args.database_url) as session:
        if args.id:
            board = session.get(CompanyBoard, uuid.UUID(args.id))
        else:
            board = find_board(session, args.provider, args.board)
        if board is None:
            print("board not found", file=sys.stderr)
            return 1
        outcome = sync_board(session, board, expire_missing=not args.no_expire)
    if outcome.ok and outcome.upsert:
        u = outcome.upsert
        print(
            f"ok provider={outcome.provider} company={outcome.company_name} "
            f"fetched={outcome.jobs_fetched} inserted={u.inserted} "
            f"updated={u.updated} skipped={u.skipped} expired={u.expired}"
        )
        return 0
    if outcome.ok:
        print(f"ok provider={outcome.provider} company={outcome.company_name} unchanged fetched={outcome.jobs_fetched}")
        return 0
    print(f"failed provider={outcome.provider} error={outcome.error}", file=sys.stderr)
    return 1


def cmd_sync_all(args: argparse.Namespace) -> int:
    with _session(args.database_url) as session:
        run = sync_all_active(
            session,
            provider=args.provider,
            expire_missing=not args.no_expire,
        )
    print(
        f"sync_all attempted={run.boards_attempted} "
        f"succeeded={run.boards_succeeded} failed={run.boards_failed} "
        f"fetched={run.jobs_fetched} inserted={run.jobs_inserted} "
        f"updated={run.jobs_updated} merged={run.jobs_merged} "
        f"dupes={run.duplicates_detected} quarantined={run.jobs_quarantined} "
        f"expired={run.jobs_expired} reactivated={run.jobs_reactivated} "
        f"invalid_urls={run.invalid_urls} duration_ms={run.duration_ms} "
        f"run_id={run.sync_run_id}"
    )
    for r in run.results:
        if r.ok and r.upsert:
            print(
                f"  ok {r.provider}/{r.company_name} fetched={r.jobs_fetched} "
                f"ins={r.upsert.inserted} upd={r.upsert.updated} exp={r.upsert.expired}"
            )
        else:
            print(f"  FAIL {r.provider}/{r.company_name}: {r.error}")
    return 0 if run.boards_failed == 0 else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="hireasian-ingestion")
    sub = parser.add_subparsers(dest="command", required=True)

    seed = sub.add_parser("seed-fixture", help="Load Greenhouse fixture JSON into the jobs table")
    seed.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE)
    seed.add_argument("--company", default="Acme")
    seed.add_argument("--board", default="acme")
    seed.add_argument("--database-url", default=None)

    live = sub.add_parser("fetch-board", help="Fetch a public Greenhouse board and upsert jobs")
    live.add_argument("--board", required=True, help="Greenhouse board token, e.g. stripe")
    live.add_argument("--company", default=None, help="Display company name (defaults to board)")
    live.add_argument("--database-url", default=None)

    reg = sub.add_parser("register-board", help="Register a company ATS board in the registry")
    reg.add_argument("--company", required=True)
    reg.add_argument("--provider", required=True)
    reg.add_argument("--board", required=True, help="Board slug / token / identifier")
    reg.add_argument("--website", default=None)
    reg.add_argument("--careers-page", default=None)
    reg.add_argument("--industry", default=None)
    reg.add_argument("--location", default=None)
    reg.add_argument("--countries", default=None, help="Pipe-separated country codes")
    reg.add_argument("--database-url", default=None)

    imp = sub.add_parser("import-boards", help="Import boards from CSV")
    imp.add_argument("--csv", type=Path, required=True)
    imp.add_argument("--database-url", default=None)

    reg_imp = sub.add_parser(
        "import-registry", help="Import the vendored career-ops employer registry (CC BY 4.0)"
    )
    reg_imp.add_argument(
        "--activate", action="store_true",
        help="Schedule boards on providers with a native adapter (greenhouse, lever, ashby, smartrecruiters, workday, personio, workable)",
    )
    reg_imp.add_argument("--database-url", default=None)

    sync_one = sub.add_parser("sync-board", help="Sync one registered board")
    sync_one.add_argument("--id", default=None, help="Company board UUID")
    sync_one.add_argument("--provider", default=None)
    sync_one.add_argument("--board", default=None)
    sync_one.add_argument("--no-expire", action="store_true")
    sync_one.add_argument("--database-url", default=None)

    sync_all = sub.add_parser("sync-all", help="Sync all active boards (isolates failures)")
    sync_all.add_argument("--provider", default=None)
    sync_all.add_argument("--no-expire", action="store_true")
    sync_all.add_argument("--database-url", default=None)

    args = parser.parse_args(argv)
    if args.command == "seed-fixture":
        seed_fixture(
            fixture_path=args.fixture,
            company_name=args.company,
            board_token=args.board,
            database_url=args.database_url,
        )
        return 0
    if args.command == "fetch-board":
        fetch_board(
            board_token=args.board,
            company_name=args.company or args.board.replace("-", " ").title(),
            database_url=args.database_url,
        )
        return 0
    if args.command == "register-board":
        return cmd_register(args)
    if args.command == "import-boards":
        return cmd_import_csv(args)
    if args.command == "import-registry":
        return cmd_import_registry(args)
    if args.command == "sync-board":
        if not args.id and not (args.provider and args.board):
            print("sync-board requires --id or --provider + --board", file=sys.stderr)
            return 2
        return cmd_sync_board(args)
    if args.command == "sync-all":
        return cmd_sync_all(args)
    return 1


if __name__ == "__main__":
    sys.exit(main())
