from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from sqlalchemy.orm import Session

from app.db import make_engine
from app.models.job import Base
from hireasian_ingestion.normalize import parse_greenhouse_board
from hireasian_ingestion.upsert import upsert_jobs

DEFAULT_FIXTURE = (
    Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "greenhouse_board.json"
)


def seed_fixture(
    *,
    fixture_path: Path,
    company_name: str,
    board_token: str,
    database_url: str | None,
) -> None:
    payload = json.loads(fixture_path.read_text())
    jobs = parse_greenhouse_board(
        payload, board_token=board_token, company_name=company_name
    )
    engine = make_engine(database_url) if database_url else make_engine()
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        result = upsert_jobs(session, jobs)
    print(
        f"seeded fixture={fixture_path} inserted={result.inserted} "
        f"updated={result.updated} skipped={result.skipped}"
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="hireasian-ingestion")
    sub = parser.add_subparsers(dest="command", required=True)

    seed = sub.add_parser("seed-fixture", help="Load Greenhouse fixture JSON into the jobs table")
    seed.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE)
    seed.add_argument("--company", default="Acme")
    seed.add_argument("--board", default="acme")
    seed.add_argument("--database-url", default=None)

    args = parser.parse_args(argv)
    if args.command == "seed-fixture":
        seed_fixture(
            fixture_path=args.fixture,
            company_name=args.company,
            board_token=args.board,
            database_url=args.database_url,
        )
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
