"""Inbound webhooks — confirmation email → Applied (Resend/Postmark later)."""

from __future__ import annotations

import hmac
import os
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models.application import Application
from app.models.candidate import Candidate
from app.modules.analytics import capture
from app.modules.applications.status import apply_status_transition
from app.platform.outbox import enqueue_outbox

router = APIRouter(tags=["webhooks"])

# Only these statuses may flip to Applied via email proof.
_CONFIRMABLE = frozenset({"submitted_unconfirmed", "submission_unknown"})

_DEV_DEFAULT_SECRETS = frozenset(
    {
        "hireasian-dev-webhook",
        "dev",
        "changeme",
        "webhook-dev",
    }
)


def store_billing_webhook_allowed() -> bool:
    explicit = os.getenv("HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK", "").strip().lower()
    return explicit in {"1", "true", "yes", "on"}


class StoreBillingIn(BaseModel):
    event: str = Field(description="purchase | renewal | cancellation")
    candidate_id: UUID | None = None
    product_id: str | None = None
    receipt: str | None = None


def _require_store_signature(x_store_signature: str | None = Header(default=None)) -> None:
    if not store_billing_webhook_allowed():
        raise HTTPException(
            status_code=403,
            detail={
                "code": "store_billing_webhook_blocked",
                "message": "Store billing webhooks are disabled unless HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK=1",
            },
        )
    store_secret = (os.getenv("HIREASIAN_STORE_WEBHOOK_SECRET") or "").strip()
    if not store_secret:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "missing_webhook_secret",
                "message": "HIREASIAN_STORE_WEBHOOK_SECRET is not configured",
            },
        )
    if (x_store_signature or "") != store_secret:
        raise HTTPException(status_code=401, detail="Invalid store webhook signature")


class EmailConfirmIn(BaseModel):
    application_id: UUID | None = None
    # Fallback matching when ESP only forwards subject/body
    subject: str = ""
    from_email: str = ""
    body_text: str = ""
    proof: str = Field(default="email", description="email | user")
    # Optional ownership bind — when set, must match application owner
    candidate_id: UUID | None = None
    owner_email: str | None = None


class EmailConfirmOut(BaseModel):
    application_id: UUID
    status: str
    proof: str
    idempotent: bool = False


def _env_is_production() -> bool:
    return (os.getenv("HIREASIAN_ENV") or os.getenv("ENV") or "").strip().lower() in {
        "production",
        "prod",
    }


def _email_confirm_secrets() -> list[str]:
    """Request-time secrets (never module-import frozen defaults)."""
    secrets: list[str] = []
    for key in ("HIREASIAN_WEBHOOK_SECRET", "APPLICATION_CONFIRM_WEBHOOK_SECRET"):
        val = (os.getenv(key) or "").strip()
        if val:
            secrets.append(val)
    if not secrets and not _env_is_production():
        secrets.append("hireasian-dev-webhook")
    return secrets


def _require_secret(x_webhook_secret: str | None = Header(default=None)) -> None:
    provided = (x_webhook_secret or "").strip()
    allowed = _email_confirm_secrets()
    if not allowed:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "webhook_secret_unset",
                "message": "Email confirm webhook secret is not configured",
            },
        )
    if _env_is_production() and any(s.lower() in _DEV_DEFAULT_SECRETS for s in allowed):
        raise HTTPException(
            status_code=503,
            detail={
                "code": "webhook_secret_insecure",
                "message": "Production rejects known-default webhook secrets",
            },
        )
    if not provided or not any(hmac.compare_digest(provided, s) for s in allowed):
        raise HTTPException(status_code=401, detail="Invalid webhook secret")


def _resolve_application(session: Session, body: EmailConfirmIn) -> Application:
    row: Application | None = None
    if body.application_id is not None:
        row = session.get(Application, body.application_id)
    if row is None and body.subject:
        for token in body.subject.replace(",", " ").split():
            try:
                maybe = UUID(token.strip("[]()<>"))
            except ValueError:
                continue
            row = session.get(Application, maybe)
            if row is not None:
                break
    if row is None:
        raise HTTPException(status_code=404, detail="Application not found for email proof")
    return row


def _assert_owner(session: Session, row: Application, body: EmailConfirmIn) -> None:
    """When ESP supplies owner hints, they must match the application owner.

    ``from_email`` alone is informational (often the employer) — never treat as owner.
    """
    if body.candidate_id is not None:
        cand = session.get(Candidate, body.candidate_id)
        if cand is None:
            raise HTTPException(status_code=403, detail="Owner candidate_id not found")
        owner_keys = {str(cand.id), (cand.auth_sub or "").strip()}
        if row.device_id not in owner_keys:
            raise HTTPException(status_code=403, detail="Application owner mismatch")
    if body.owner_email:
        owner = body.owner_email.strip().lower()
        cand = session.scalars(select(Candidate).where(Candidate.email == owner)).first()
        if cand is None:
            raise HTTPException(status_code=403, detail="Owner email not found")
        owner_keys = {str(cand.id), (cand.auth_sub or "").strip()}
        if row.device_id not in owner_keys:
            raise HTTPException(status_code=403, detail="Application owner mismatch")


@router.post("/webhooks/email/application-confirmed", response_model=EmailConfirmOut)
def confirm_application_from_email(
    body: EmailConfirmIn,
    session: Session = Depends(get_session),
    _: None = Depends(_require_secret),
    x_idempotency_key: str | None = Header(default=None, alias="X-Idempotency-Key"),
) -> EmailConfirmOut:
    """Mark Applied from a confirmation email (employer reply or ESP inbound parse)."""
    row = _resolve_application(session, body)
    _assert_owner(session, row, body)

    # Idempotent replay — never claim a second transition.
    if row.status == "applied" and row.confirmed:
        return EmailConfirmOut(
            application_id=row.id, status=row.status, proof="email", idempotent=True
        )

    if row.status not in _CONFIRMABLE:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "not_confirmable",
                "message": f"Status {row.status!r} cannot be confirmed via email proof",
                "allowed": sorted(_CONFIRMABLE),
            },
        )

    idem = (x_idempotency_key or "").strip()
    if idem:
        exec_blob = dict(row.execution or {})
        seen = list(exec_blob.get("email_confirm_idempotency_keys") or [])
        if idem in seen:
            return EmailConfirmOut(
                application_id=row.id, status=row.status, proof="email", idempotent=True
            )
        seen.append(idem)
        # Cap growth
        exec_blob["email_confirm_idempotency_keys"] = seen[-20:]
        row.execution = exec_blob

    apply_status_transition(row, new_status="applied", confirmed=True)
    row.confirmed = True
    enqueue_outbox(
        session,
        event_type="application.status_changed",
        aggregate_type="application",
        aggregate_id=str(row.id),
        payload={"application_id": str(row.id), "status": "applied", "proof": "email"},
    )
    session.commit()
    capture(
        "application_confirmed",
        properties={"job_id": str(row.job_id), "proof": "email"},
    )
    return EmailConfirmOut(
        application_id=row.id, status=row.status, proof="email", idempotent=False
    )


@router.post("/webhooks/billing/store")
def billing_store_webhook(
    body: StoreBillingIn,
    _: None = Depends(_require_store_signature),
) -> dict[str, str]:
    """Stub for App Store / Play server notifications — no entitlements applied in lab."""
    return {
        "status": "rejected",
        "detail": "Store receipt validation not wired; no entitlements changed",
        "event": body.event,
    }
