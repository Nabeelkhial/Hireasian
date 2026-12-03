import json
from pathlib import Path

from hireasian_ingestion.normalize import parse_greenhouse_board

FIXTURE = Path(__file__).parent / "fixtures" / "greenhouse_board.json"


def test_parse_greenhouse_board_happy_path():
    payload = json.loads(FIXTURE.read_text())
    jobs = parse_greenhouse_board(payload, board_token="acme", company_name="Acme")
    assert len(jobs) == 2
    assert jobs[0].source == "greenhouse"
    assert jobs[0].external_id == "4001001"
    assert jobs[0].title == "Senior Backend Engineer"
    assert jobs[0].company_name == "Acme"
    assert jobs[0].location == "Singapore"
    assert jobs[0].apply_url == "https://boards.greenhouse.io/acme/jobs/4001001"
    assert jobs[0].source_url == jobs[0].apply_url
    assert jobs[0].description_text == "Build APIs for Asia markets."
    assert jobs[0].is_active is True
    assert len(jobs[0].content_hash) == 64
    assert jobs[0].raw["id"] == payload["jobs"][0]["id"]
    assert len(jobs[0].content_hash) == 64


def test_parse_greenhouse_skips_missing_id():
    payload = {"jobs": [{"title": "No id", "absolute_url": "https://x"}]}
    assert parse_greenhouse_board(payload, board_token="acme", company_name="Acme") == []
