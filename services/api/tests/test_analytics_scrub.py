"""Analytics must not log blocked PII keys."""

from __future__ import annotations

import logging

from app.modules.analytics import capture


def test_capture_scrubs_pii_keys(caplog):
    with caplog.at_level(logging.INFO, logger="hireasian.analytics"):
        capture(
            "test_event",
            properties={
                "email": "secret@example.com",
                "first": "Ada",
                "job_id": "abc",
                "score": 12,
            },
        )
    blob = " ".join(r.message for r in caplog.records)
    assert "secret@example.com" not in blob
    assert "Ada" not in blob
    assert "job_id" in blob or "abc" in blob


def test_scrub_blocks_key_parts_and_email_values():
    from app.modules.analytics import scrub

    out = scrub({"candidate_email": "a", "access_token": "t", "first_name": "Ada", "phone": "1",
                 "device_id": "ada@example.com", "job_id": "j1", "decision": "interested"})
    assert out == {"job_id": "j1", "decision": "interested"}
