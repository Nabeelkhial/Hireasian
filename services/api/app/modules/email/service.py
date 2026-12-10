"""Resend-backed email sender with idempotency and honest delivery status.

If RESEND_API_KEY is missing, all sends return status=blocked — never simulated success.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time
import urllib.error
import urllib.request
from threading import Lock
from typing import Any

from app.modules.email.templates import (
    application_html,
    invitation_html,
    security_html,
    test_html,
)

logger = logging.getLogger(__name__)

_IDEMPOTENCY: dict[str, dict[str, Any]] = {}
_LOCK = Lock()


def email_provider_status() -> dict[str, Any]:
    key = (os.getenv("RESEND_API_KEY") or "").strip()
    return {
        "provider": "resend",
        "configured": bool(key),
        "status": "ready" if key else "blocked",
        "detail": None if key else "RESEND_API_KEY not set",
        "from": (os.getenv("RESEND_FROM") or "OpenJobClaw <noreply@openjobclaw.org>").strip(),
    }


_SINK: list[dict[str, Any]] = []


def email_sink_records() -> list[dict[str, Any]]:
    """Lab audit trail when HIREASIAN_EMAIL_SINK=log — never claims delivery."""
    return list(_SINK)


def clear_email_sink() -> None:
    _SINK.clear()


def send_email(
    *,
    to_email: str,
    subject: str,
    html: str,
    text: str | None = None,
    idempotency_key: str | None = None,
    tags: list[str] | None = None,
) -> dict[str, Any]:
    """Send via Resend HTTP API. Returns delivery state from provider response only."""
    status = email_provider_status()
    if not status["configured"]:
        sink_mode = (os.getenv("HIREASIAN_EMAIL_SINK") or "").strip().lower()
        record = {
            "status": "blocked",
            "provider": "resend",
            "detail": "RESEND_API_KEY not set — email interface present but not live",
            "provider_message_id": None,
            "to_domain": (to_email.split("@")[-1] if "@" in to_email else None),
            "subject": subject[:120],
            "sink": sink_mode == "log",
        }
        if sink_mode == "log":
            with _LOCK:
                _SINK.append(record)
            logger.info(
                "email.sink status=blocked to_domain=%s subject=%s",
                record["to_domain"],
                record["subject"],
            )
        return {
            "status": "blocked",
            "provider": "resend",
            "detail": record["detail"],
            "provider_message_id": None,
            "sink": record["sink"],
        }

    key = idempotency_key or hashlib.sha256(
        f"{to_email}|{subject}|{html}".encode()
    ).hexdigest()[:32]
    with _LOCK:
        cached = _IDEMPOTENCY.get(key)
        if cached and cached.get("status") == "sent":
            return {**cached, "idempotent_replay": True}

    from_addr = (os.getenv("RESEND_FROM") or "OpenJobClaw <noreply@openjobclaw.org>").strip()
    payload: dict[str, Any] = {
        "from": from_addr,
        "to": [to_email],
        "subject": subject,
        "html": html,
    }
    if text:
        payload["text"] = text
    if tags:
        payload["tags"] = [{"name": t, "value": "true"} for t in tags[:5]]

    api_key = (os.getenv("RESEND_API_KEY") or "").strip()
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Idempotency-Key": key,
            # Cloudflare rejects Python-urllib’s default UA (error 1010).
            "User-Agent": "OpenJobClaw-API/1.0 (+https://openjobclaw.org)",
            "Accept": "application/json",
        },
        method="POST",
    )

    last_err: str | None = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = json.loads(resp.read().decode() or "{}")
                result = {
                    "status": "sent",
                    "provider": "resend",
                    "provider_message_id": body.get("id"),
                    "detail": None,
                    "attempt": attempt + 1,
                }
                with _LOCK:
                    _IDEMPOTENCY[key] = result
                return result
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode(errors="replace")[:500]
            last_err = f"HTTP {exc.code}: {err_body}"
            if exc.code in (429, 500, 502, 503) and attempt < 2:
                time.sleep(0.5 * (attempt + 1))
                continue
            break
        except Exception as exc:  # noqa: BLE001
            last_err = str(exc)
            if attempt < 2:
                time.sleep(0.5 * (attempt + 1))
                continue
            break

    result = {
        "status": "failed",
        "provider": "resend",
        "provider_message_id": None,
        "detail": last_err or "send failed",
    }
    logger.warning("email.send_failed to=%s detail=%s", to_email, last_err)
    with _LOCK:
        _IDEMPOTENCY[key] = result
    return result


def send_invitation_email(
    *,
    to_email: str,
    organization_name: str,
    invite_token: str,
    role: str,
    idempotency_key: str,
) -> dict[str, Any]:
    subject, html, text = invitation_html(
        organization_name=organization_name,
        role=role,
        invite_token=invite_token,
    )
    return send_email(
        to_email=to_email,
        subject=subject,
        html=html,
        text=text,
        idempotency_key=idempotency_key,
        tags=["invitation"],
    )


def send_security_email(
    *, to_email: str, subject: str, body: str, idempotency_key: str
) -> dict[str, Any]:
    html, text = security_html(subject=subject, body=body)
    return send_email(
        to_email=to_email,
        subject=subject,
        html=html,
        text=text,
        idempotency_key=idempotency_key,
        tags=["security"],
    )


def send_application_notification(
    *,
    to_email: str,
    job_title: str,
    idempotency_key: str,
) -> dict[str, Any]:
    subject, html, text = application_html(job_title=job_title)
    return send_email(
        to_email=to_email,
        subject=subject,
        html=html,
        text=text,
        idempotency_key=idempotency_key,
        tags=["application"],
    )


def send_test_email(
    *,
    to_email: str,
    note: str | None = None,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    subject, html, text = test_html(note=note)
    return send_email(
        to_email=to_email,
        subject=subject,
        html=html,
        text=text,
        idempotency_key=idempotency_key or f"email_test:{to_email}:{int(time.time())}",
        tags=["test"],
    )
