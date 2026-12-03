"""Sandbox ATS adapter — records faux provider ids locally; never calls HTTP."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult

_SANDBOX_SUBMISSIONS: dict[str, dict[str, Any]] = {}


def sandbox_submission_store() -> dict[str, dict[str, Any]]:
    """Test hook: in-memory faux provider receipts (not durable)."""
    return _SANDBOX_SUBMISSIONS


class SandboxAtsAdapter:
    adapter_id = "sandbox_ats"

    def capability(self) -> Capability:
        return Capability(
            provider="sandbox",
            discovery=True,
            schema=True,
            submission=True,
            confirmation=True,
            auth="none",
            notes="Lab-only faux ATS — no outbound HTTP",
        )

    def supports(self, job: Any) -> bool:
        src = str(getattr(job, "source", "") or "").lower()
        tags = getattr(job, "tags", None) or []
        tag_set = {str(t).lower() for t in tags} if isinstance(tags, list) else set()
        return src == "sandbox" or "sandbox_ats" in tag_set

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        return {
            "provider": "sandbox",
            "fields": [
                {"id": "work_auth", "required": True, "type": "string"},
                {"id": "motivation", "required": False, "type": "string"},
            ],
        }

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]:
        return {
            "candidate_id": snapshot.get("candidate_id"),
            "job_id": str(getattr(application, "job_id", "")),
            "answers": answers,
            "resume_text_hash": snapshot.get("resume_text_hash"),
        }

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        missing = []
        for field in schema.get("fields", []):
            if field.get("required") and not (payload.get("answers") or {}).get(field["id"]):
                missing.append(field["id"])
        return {"ok": not missing, "missing": missing}

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult:
        from app.models.job import Job

        job = session.get(Job, application.job_id)
        if job is None or not self.supports(job):
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="permanent",
                detail="Job not eligible for sandbox ATS adapter",
            )

        provider_app_id = f"sbx_app_{uuid4().hex[:16]}"
        provider_job_id = f"sbx_job_{getattr(job, 'external_id', None) or job.id}"
        received_at = datetime.now(timezone.utc).isoformat()
        record = {
            "provider": "sandbox",
            "provider_application_id": provider_app_id,
            "provider_job_id": provider_job_id,
            "received_at": received_at,
            "adapter_id": self.adapter_id,
            "payload_hash": (payload.get("resume_text_hash") or "")[:32],
        }
        _SANDBOX_SUBMISSIONS[provider_app_id] = record
        return SubmitResult(
            ok=True,
            confirmation="accepted",
            evidence=record,
        )

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]:
        row = _SANDBOX_SUBMISSIONS.get(reference)
        if row is None:
            return {"found": False, "detail": "Sandbox reference not in local store"}
        return {"found": True, "status": "accepted", **row}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 0, "retryable": False}

    def classify_error(self, response: Any) -> str:
        return "permanent"