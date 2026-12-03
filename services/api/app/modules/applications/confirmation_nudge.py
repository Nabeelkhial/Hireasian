"""In-app nudges for applications stuck in submitted_unconfirmed.

Never auto-marks Applied. Email/push are not sent from this path.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.job import Job
from app.modules.notifications.in_app import emit_in_app_notification

NUDGE_AFTER_DAYS = 7
KIND = "application_confirm_nudge"


def nudge_unconfirmed_applications(
    session: Session,
    *,
    candidate_id: UUID,
    device_id: str,
    older_than_days: int = NUDGE_AFTER_DAYS,
) -> dict[str, Any]:
    """Emit idempotent in-app nudges for unconfirmed submissions older than N days."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=max(1, older_than_days))
    rows = session.scalars(
        select(Application).where(
            Application.device_id == device_id,
            Application.status == "submitted_unconfirmed",
            Application.confirmed.is_(False),
            Application.updated_at <= cutoff,
        )
    ).all()

    created = 0
    for row in rows:
        job = session.get(Job, row.job_id)
        title = "Confirm you applied?"
        company = (job.company_name if job else "this employer") or "this employer"
        role = (job.title if job else "this role") or "this role"
        body = (
            f"Your application to {role} at {company} is still “Submitted — confirm”. "
            "We only mark Applied after you confirm or a confirmation email arrives — "
            "never automatically."
        )
        key = f"{KIND}:{row.id}:{older_than_days}d"
        note = emit_in_app_notification(
            session,
            candidate_id=candidate_id,
            kind=KIND,
            title=title,
            body=body,
            idempotency_key=key,
        )
        if note is not None and note.idempotency_key == key:
            # Count only when we may have just created or reused; treat as nudged either way
            created += 1

    if created:
        session.commit()

    return {
        "nudged": created,
        "older_than_days": older_than_days,
        "kind": KIND,
    }
