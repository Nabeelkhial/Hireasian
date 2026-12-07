from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException

STATUSES = frozenset(
    {
        # Assisted legacy
        "preparing",
        "ready",
        "awaiting_approval",
        "approved",
        "submitted_unconfirmed",
        "applied",
        "not_applied",
        "withdrawn",
        "expired",
        # Phase 21 autonomous
        "queued",
        "submitting",
        "needs_candidate_review",
        "requires_human",
        "blocked_by_provider",
        "duplicate_prevented",
        "failed_retryable",
        "failed_permanent",
        "cancelled",
        "revoked",
        # Phase 22 — timeout after possible provider acceptance; never blind-retry
        "submission_unknown",
    }
)

SUBMISSION_CHANNELS = frozenset(
    {"partner_api", "assisted", "email", "hireasian_inplatform", "browser_permitted", "browser_form"}
)

# Default remains assisted; autonomous paths set channel explicitly.
DEFAULT_CHANNEL = "assisted"

AUTONOMOUS_TERMINAL = frozenset(
    {
        "applied",
        "not_applied",
        "withdrawn",
        "expired",
        "duplicate_prevented",
        "failed_permanent",
        "cancelled",
        "revoked",
        "blocked_by_provider",
        "submission_unknown",
    }
)

CANCELABLE_AUTONOMOUS = frozenset(
    {
        "queued",
        "preparing",
        "ready",
        "needs_candidate_review",
        "failed_retryable",
        "awaiting_approval",
        "approved",
    }
)

# Already sent or unknown — candidate cannot "undo" as if never submitted
NON_CANCELABLE_AFTER_SUBMIT = frozenset(
    {
        "submitting",
        "submitted_unconfirmed",
        "applied",
        "submission_unknown",
        "duplicate_prevented",
    }
)


def can_mark_applied(*, confirmed: bool | None, approved_at: Any) -> bool:
    return confirmed is True and approved_at is not None


def apply_status_transition(
    row: Any,
    *,
    new_status: str,
    confirmed: bool | None = None,
) -> None:
    """Enforce approval + confirmation in the service layer, not the UI."""
    if new_status not in STATUSES:
        raise HTTPException(status_code=422, detail="Invalid status")

    if new_status == "approved":
        row.approved_at = datetime.now(timezone.utc)
        row.status = "approved"
        return

    if new_status == "applied":
        if confirmed is not True:
            raise HTTPException(
                status_code=422,
                detail="Marking applied requires confirmed: true",
            )
        if getattr(row, "approved_at", None) is None:
            # Assisted flow: candidate confirming submission implies approval.
            row.approved_at = datetime.now(timezone.utc)
        row.status = "applied"
        return

    if new_status == "submitted_unconfirmed":
        # Assisted apply: candidate pressed submit in the in-app browser.
        if getattr(row, "approved_at", None) is None:
            row.approved_at = datetime.now(timezone.utc)
        row.status = "submitted_unconfirmed"
        return

    if new_status == "not_applied":
        # Candidate said they did not submit (7-day unconfirmed nudge).
        row.status = "not_applied"
        return

    row.status = new_status
