import json
from pathlib import Path

from hireasian_ingestion.normalize import NormalizedJob, parse_greenhouse_board

FIXTURE = Path(__file__).parent / "fixtures" / "greenhouse_board.json"


def test_parse_greenhouse_board_happy_path():
    payload = json.loads(FIXTURE.read_text())
    jobs = parse_greenhouse_board(payload, board_token="acme", company_name="Acme")
    assert len(jobs) == 2
    assert jobs[0] == NormalizedJob(
        source="greenhouse",
        external_id="4001001",
        title="Senior Backend Engineer",
        company_name="Acme",
        location="Singapore",
        apply_url="https://boards.greenhouse.io/acme/jobs/4001001",
        description_text="Build APIs for Asia markets.",
        is_active=True,
        content_hash=jobs[0].content_hash,
        raw=payload["jobs"][0],
    )
    assert len(jobs[0].content_hash) == 64


def test_parse_greenhouse_skips_missing_id():
    payload = {"jobs": [{"title": "No id", "absolute_url": "https://x"}]}
    assert parse_greenhouse_board(payload, board_token="acme", company_name="Acme") == []
