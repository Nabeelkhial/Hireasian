"""Email service — blocked when RESEND_API_KEY missing; no simulated success."""

from __future__ import annotations

from unittest.mock import patch

from app.modules.email.service import (
    clear_email_sink,
    email_provider_status,
    email_sink_records,
    send_email,
    send_test_email,
)


def test_email_provider_status_blocked_without_key(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    status = email_provider_status()
    assert status["status"] == "blocked"
    assert status["configured"] is False


def test_send_email_blocked_without_api_key(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    result = send_email(
        to_email="user@example.com",
        subject="Test",
        html="<p>hi</p>",
        idempotency_key="email-test-blocked",
    )
    assert result["status"] == "blocked"
    assert result.get("provider_message_id") is None


def test_email_sink_logs_blocked_attempts(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.setenv("HIREASIAN_EMAIL_SINK", "log")
    clear_email_sink()
    result = send_email(
        to_email="user@example.com",
        subject="Confirm you applied",
        html="<p>hi</p>",
        idempotency_key="email-sink-1",
    )
    assert result["status"] == "blocked"
    assert result.get("sink") is True
    records = email_sink_records()
    assert len(records) == 1
    assert records[0]["to_domain"] == "example.com"
    assert records[0]["status"] == "blocked"
    # Sink never invents a provider message id
    assert records[0]["provider_message_id"] is None


def test_send_email_does_not_call_network_when_blocked(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)

    with patch("urllib.request.urlopen") as urlopen:
        send_test_email(to_email="user@example.com", idempotency_key="no-network")
        urlopen.assert_not_called()


def test_send_email_configured_ready(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key")
    status = email_provider_status()
    assert status["configured"] is True
    assert status["status"] == "ready"