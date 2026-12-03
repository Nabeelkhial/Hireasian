"""Emit marketplace events with privacy filtering and idempotency."""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.marketplace import MarketplaceEvent
from app.modules.analytics import capture
from app.modules.marketplace.taxonomy import (
    ALL_EVENTS,
    BLOCKED_PROPERTY_KEYS,
    EVENT_VERSION,
)
from app.platform.outbox import enqueue_outbox


def _safe_props(properties: dict[str, Any] | None) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in (properties or {}).items():
        if k.lower() in BLOCKED_PROPERTY_KEYS:
            continue
        if isinstance(v, (str, int, float, bool)) or v is None:
            out[k] = v
        elif isinstance(v, (list, dict)):
            # Shallow allow — still drop nested blocked keys for dicts
            if isinstance(v, dict):
                out[k] = {
                    sk: sv
                    for sk, sv in v.items()
                    if sk.lower() not in BLOCKED_PROPERTY_KEYS
                    and isinstance(sv, (str, int, float, bool, type(None)))
                }
            else:
                out[k] = [x for x in v if isinstance(x, (str, int, float, bool))][:20]
    return out


def _default_idempotency(
    event_name: str,
    *,
    actor_id: str | None,
    organization_id: UUID | None,
    job_id: UUID | None,
    candidate_id: UUID | None,
    properties: dict[str, Any],
) -> str:
    raw = "|".join(
        [
            event_name,
            actor_id or "",
            str(organization_id or ""),
            str(job_id or ""),
            str(candidate_id or ""),
            str(properties.get("decision") or ""),
            str(properties.get("application_id") or ""),
            str(properties.get("ats_id") or ""),
            str(properties.get("swipe_id") or ""),
        ]
    )
    return hashlib.sha256(raw.encode()).hexdigest()[:48]


def emit_marketplace_event(
    session: Session,
    *,
    event_name: str,
    actor_type: str,
    actor_id: str | UUID | None = None,
    organization_id: UUID | None = None,
    job_id: UUID | None = None,
    candidate_id: UUID | None = None,
    source: str = "api",
    properties: dict[str, Any] | None = None,
    idempotency_key: str | None = None,
    enqueue: bool = True,
) -> MarketplaceEvent | None:
    """Persist a marketplace event. Duplicate idempotency_key → return existing (no double count)."""
    if event_name not in ALL_EVENTS:
        raise ValueError(f"Unknown marketplace event: {event_name}")

    props = _safe_props(properties)
    actor = str(actor_id) if actor_id is not None else None
    key = idempotency_key or _default_idempotency(
        event_name,
        actor_id=actor,
        organization_id=organization_id,
        job_id=job_id,
        candidate_id=candidate_id,
        properties=props,
    )

    existing = session.scalar(
        select(MarketplaceEvent).where(MarketplaceEvent.idempotency_key == key)
    )
    if existing is not None:
        return existing

    row = MarketplaceEvent(
        id=uuid4(),
        event_name=event_name,
        event_version=EVENT_VERSION,
        occurred_at=datetime.now(timezone.utc),
        actor_type=actor_type,
        actor_id=actor,
        organization_id=organization_id,
        job_id=job_id,
        candidate_id=candidate_id,
        source=source,
        properties=props,
        idempotency_key=key,
    )
    session.add(row)
    if enqueue:
        enqueue_outbox(
            session,
            event_type=f"marketplace.{event_name}",
            aggregate_type="marketplace_event",
            aggregate_id=str(row.id),
            payload={
                "event_name": event_name,
                "event_version": EVENT_VERSION,
                "actor_type": actor_type,
                "organization_id": str(organization_id) if organization_id else None,
                "job_id": str(job_id) if job_id else None,
                "candidate_id": str(candidate_id) if candidate_id else None,
                "properties": props,
            },
        )
    capture(event_name, properties={"version": EVENT_VERSION, **props})
    return row
