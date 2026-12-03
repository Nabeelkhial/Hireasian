"""Greenhouse Job Board adapter — schema + mock submit; live needs per-board API key."""

from __future__ import annotations

import os
from typing import Any

from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult


class GreenhouseAdapter:
    adapter_id = "greenhouse"

    def capability(self) -> Capability:
        return Capability(
            provider="greenhouse",
            discovery=True,
            schema=True,
            submission=False,  # live submit EXTERNALLY BLOCKED without board key
            confirmation=False,
            auth="per_board_job_board_api_key",
            rate_limit="provider_429",
            notes="POST boards-api.greenhouse.io requires employer Job Board API key",
        )

    def supports(self, job: Any) -> bool:
        return str(getattr(job, "source", "") or "").lower() == "greenhouse"

    def _board_key(self, job: Any) -> str | None:
        # Future: look up encrypted credential by company_board_id.
        # Env override for controlled sandbox only.
        return (os.getenv("GREENHOUSE_JOB_BOARD_API_KEY") or "").strip() or None

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        raw = getattr(job, "raw", None) or {}
        questions = raw.get("questions") if isinstance(raw, dict) else None
        if isinstance(questions, list) and questions:
            fields = [
                {
                    "id": str(q.get("name") or q.get("label") or idx),
                    "required": bool(q.get("required")),
                    "type": str(q.get("type") or "input_text"),
                    "label": q.get("label"),
                }
                for idx, q in enumerate(questions)
                if isinstance(q, dict)
            ]
        else:
            fields = [
                {"id": "first_name", "required": True, "type": "input_text"},
                {"id": "last_name", "required": True, "type": "input_text"},
                {"id": "email", "required": True, "type": "input_text"},
                {"id": "resume", "required": True, "type": "input_file"},
            ]
        return {"provider": "greenhouse", "fields": fields}

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]:
        return {
            "first_name": snapshot.get("first") or "",
            "last_name": snapshot.get("last") or "",
            "email": snapshot.get("email") or "",
            "phone": snapshot.get("phone") or "",
            "answers": answers,
            "resume_text_hash": snapshot.get("resume_text_hash"),
        }

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        missing = []
        for field in schema.get("fields", []):
            fid = field["id"]
            if not field.get("required"):
                continue
            if fid in ("first_name", "last_name", "email", "phone", "resume"):
                key = "resume_text_hash" if fid == "resume" else fid
                if not payload.get(key):
                    missing.append(fid)
            elif not (payload.get("answers") or {}).get(fid):
                missing.append(fid)
        return {"ok": not missing, "missing": missing}

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult:
        from app.models.job import Job

        job = session.get(Job, application.job_id)
        if job is None or not self.supports(job):
            return SubmitResult(
                ok=False, confirmation="unknown", error_class="permanent", detail="Not a Greenhouse job"
            )
        if not self._board_key(job):
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="auth_missing",
                detail="Greenhouse Job Board API key not configured for this board",
            )
        # Live HTTP submit intentionally not called without explicit sandbox flag.
        if os.getenv("GREENHOUSE_LIVE_SUBMIT", "").strip() != "1":
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="auth_missing",
                detail="Live Greenhouse submit disabled (set GREENHOUSE_LIVE_SUBMIT=1 only in controlled sandbox)",
            )
        return SubmitResult(
            ok=False,
            confirmation="unknown",
            error_class="permanent",
            detail="Live Greenhouse HTTP client not enabled in this build — use fixtures",
        )

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]:
        return {"found": False, "detail": "Greenhouse retrieve not implemented without Harvest API"}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 60, "retryable": True}

    def classify_error(self, response: Any) -> str:
        code = getattr(response, "status_code", None) or getattr(response, "code", None)
        if code == 429:
            return "rate_limited"
        if code in (401, 403):
            return "auth_missing"
        if code and int(code) >= 500:
            return "retryable"
        return "permanent"
