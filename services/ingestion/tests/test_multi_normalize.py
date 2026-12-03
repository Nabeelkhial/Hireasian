import json
from pathlib import Path

from hireasian_ingestion.normalize import (
    parse_ashby_board,
    parse_lever_board,
    parse_remoteok_feed,
    parse_smartrecruiters_board,
)

FIXTURES = Path(__file__).parent / "fixtures"


def test_parse_lever_board():
    payload = json.loads((FIXTURES / "lever_board.json").read_text())
    jobs = parse_lever_board(payload, company_slug="acme", company_name="Acme")
    assert len(jobs) == 2
    assert jobs[0].source == "lever"
    assert jobs[0].external_id == "lev-1001"
    assert jobs[0].location == "Dubai, UAE"
    assert "Design hiring" in (jobs[0].description_text or "")


def test_parse_remoteok_skips_legal_meta():
    payload = json.loads((FIXTURES / "remoteok_feed.json").read_text())
    jobs = parse_remoteok_feed(payload)
    assert len(jobs) == 1
    assert jobs[0].source == "remoteok"
    assert jobs[0].company_name == "Orbit Labs"
    assert jobs[0].raw.get("_attribution") == "Remote OK"


def test_parse_smartrecruiters_board():
    payload = {
        "content": [
            {
                "id": "sr-1",
                "name": "Account Manager",
                "ref": {"jobAdUrl": "https://jobs.smartrecruiters.com/Acme/sr-1"},
                "location": {"city": "Riyadh", "country": "Saudi Arabia"},
            }
        ],
        "totalFound": 1,
    }
    jobs = parse_smartrecruiters_board(
        payload, company_id="Acme", company_name="Acme Corp"
    )
    assert len(jobs) == 1
    assert jobs[0].source == "smartrecruiters"
    assert jobs[0].location == "Riyadh, Saudi Arabia"


def test_parse_ashby_board():
    payload = {
        "data": {
            "jobBoard": {
                "jobPostings": [
                    {
                        "id": "ash-1",
                        "title": "Forward Deployed Engineer",
                        "location": "Singapore",
                        "jobUrl": "https://jobs.ashbyhq.com/acme/ash-1",
                    }
                ]
            }
        }
    }
    jobs = parse_ashby_board(payload, board_slug="acme", company_name="Acme")
    assert len(jobs) == 1
    assert jobs[0].source == "ashby"
    assert jobs[0].external_id == "ash-1"
