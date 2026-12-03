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
