"""Permitted browser automation stub — CAPTCHA/auth walls stop execution."""

from __future__ import annotations

from typing import Any

from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult


class BrowserPermittedAdapter:
    adapter_id = "browser_permitted"

    def capability(self) -> Capability:
        return Capability(
            provider="browser",
            discovery=True,
            schema=False,
            submission=False,
            confirmation=False,
            auth="none",
            browser_required=True,
            notes="Not universally supported; stops on CAPTCHA / unexpected auth; no bypass",
        )

    def supports(self, job: Any) -> bool:
        # Never auto-select for production jobs without explicit allowlist.
        return False

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        return {"provider": "browser", "fields": [], "unsupported": True}

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]:
        return {"apply_url": snapshot.get("apply_url"), "answers": answers}

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        return {"ok": False, "missing": [], "detail": "Browser adapter not activated"}

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult:
        # Detected controls would set blocked_by_provider / requires_human.
        return SubmitResult(
            ok=False,
            confirmation="unknown",
            error_class="blocked_by_provider",
            detail="Browser automation not activated; CAPTCHA/auth walls are never bypassed",
        )

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]:
        return {"found": False}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 0, "retryable": False}

    def classify_error(self, response: Any) -> str:
        detail = str(response or "").lower()
        if "captcha" in detail:
            return "blocked_by_provider"
        if "login" in detail or "auth" in detail:
            return "needs_human"
        return "permanent"
