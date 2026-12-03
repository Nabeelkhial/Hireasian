"""Lever Postings adapter — schema + mock; live needs account API key."""

from __future__ import annotations

import os
from typing import Any

from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult


class LeverAdapter:
    adapter_id = "lever"

    def capability(self) -> Capability:
        return Capability(
            provider="lever",
            discovery=True,
            schema=True,
            submission=False,
            confirmation=False,
            auth="lever_account_api_key",
            rate_limit="provider_429",
            notes="Apply endpoints require Lever admin API key; handle 429 carefully",
        )

    def supports(self, job: Any) -> bool:
        return str(getattr(job, "source", "") or "").lower() == "lever"

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        return {
            "provider": "lever",
            "fields": [
                {"id": "name", "required": True, "type": "string"},
                {"id": "email", "required": True, "type": "string"},
                {"id": "resume", "required": False, "type": "file"},
                {"id": "phone", "required": False, "type": "string"},
                {"id": "org", "required": False, "type": "string"},
                {"id": "comments", "required": False, "type": "string"},
            ],
        }

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]:
        name = f"{snapshot.get('first') or ''} {snapshot.get('last') or ''}".strip()
        return {
            "name": name,
            "email": snapshot.get("email") or "",
            "phone": snapshot.get("phone") or "",
            "comments": answers.get("motivation") or "",
            "answers": answers,
        }

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        missing = [f["id"] for f in schema.get("fields", []) if f.get("required") and not payload.get(f["id"])]
        return {"ok": not missing, "missing": missing}

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult:
        if not (os.getenv("LEVER_API_KEY") or "").strip():
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="auth_missing",
                detail="Lever API key not configured",
            )
        if os.getenv("LEVER_LIVE_SUBMIT", "").strip() != "1":
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="auth_missing",
                detail="Live Lever submit disabled outside controlled sandbox",
            )
        return SubmitResult(
            ok=False,
            confirmation="unknown",
            error_class="permanent",
            detail="Live Lever HTTP client not enabled in this build — use fixtures",
        )

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]:
        return {"found": False, "detail": "Use Lever opportunities API with account key"}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 120, "retryable": True}

    def classify_error(self, response: Any) -> str:
        code = getattr(response, "status_code", None)
        if code == 429:
            return "rate_limited"
        if code in (401, 403):
            return "auth_missing"
        if code and int(code) >= 500:
            return "retryable"
        return "permanent"
