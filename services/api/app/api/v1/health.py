from __future__ import annotations

import os
import time
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import get_session

router = APIRouter(tags=["health"])

_STARTED_AT = time.time()
_VERSION = "0.1.0"


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "api", "version": _VERSION}


def _ready_payload(session: Session) -> dict[str, Any]:
    """Liveness + DB connectivity. Never returns secrets."""
    db_ok = False
    detail = "ok"
    try:
        session.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:  # noqa: BLE001 — readiness must not raise 500 with stack
        detail = type(exc).__name__
    status = "ready" if db_ok else "degraded"
    return {
        "status": status,
        "service": "api",
        "checks": {"database": {"ok": db_ok, "detail": detail if not db_ok else "ok"}},
    }


@router.get("/health/ready")
def ready(session: Session = Depends(get_session)) -> dict[str, Any]:
    return _ready_payload(session)


@router.get("/ready")
def ready_alias(session: Session = Depends(get_session)) -> dict[str, Any]:
    """Alias for load balancers that probe ``/api/v1/ready``."""
    return _ready_payload(session)


@router.get("/health/metrics")
def metrics() -> dict[str, Any]:
    """Low-cardinality process metrics for scrapers — no secrets, no PII."""
    return {
        "service": "api",
        "version": _VERSION,
        "uptime_seconds": round(time.time() - _STARTED_AT, 1),
        "env": (os.getenv("HIREASIAN_ENV") or os.getenv("ENV") or "development").strip().lower(),
        "pid": os.getpid(),
    }


@router.get("/integrations/status")
def integrations_status() -> dict[str, Any]:
    """Honest outbound integration flags for support/UI — never claims delivery."""
    import os

    from app.modules.analytics_sink import posthog_status
    from app.modules.email.service import email_provider_status

    store_billing = (os.getenv("EXPO_PUBLIC_STORE_BILLING") or os.getenv("HIREASIAN_STORE_BILLING") or "").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    return {
        "data": {
            "email": email_provider_status(),
            "posthog": posthog_status(),
            "push": {
                "provider": "expo",
                "configured": False,
                "status": "blocked",
                "detail": "APNs/FCM not connected — prefs and push-token stub only",
            },
            "store_billing": {
                "configured": store_billing,
                "status": "ready" if store_billing else "blocked",
                "detail": None if store_billing else "Store IAP not wired — QA entitlements are lab-only",
            },
        },
        "note": "blocked means the product path exists but outbound delivery/purchase is not live",
    }
