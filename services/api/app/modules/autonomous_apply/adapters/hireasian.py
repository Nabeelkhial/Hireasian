"""In-platform OpenJobClaw employer job adapter (controlled E2E path)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.ats import AtsApplication, AtsStageHistory
from app.models.candidate import Candidate
from app.models.job import Job
from app.modules.autonomous_apply.adapters.base import Capability, SubmitResult
from app.modules.marketplace.events import emit_marketplace_event


class HireAsianInPlatformAdapter:
    adapter_id = "hireasian_inplatform"

    def capability(self) -> Capability:
        return Capability(
            provider="hireasian",
            discovery=True,
            schema=True,
            submission=True,
            confirmation=True,
            auth="candidate_session",
            notes="Employer-owned OpenJobClaw jobs only",
        )

    def supports(self, job: Any) -> bool:
        return bool(
            getattr(job, "is_active", False)
            and getattr(job, "ownership", None) == "employer"
            and getattr(job, "organization_id", None) is not None
        )

    def get_application_schema(self, job: Any) -> dict[str, Any]:
        return {
            "provider": "hireasian",
            "fields": [
                {"id": "work_auth", "required": True, "type": "string"},
                {"id": "notice", "required": False, "type": "string"},
                {"id": "motivation", "required": False, "type": "string"},
            ],
        }

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]:
        return {
            "candidate_id": snapshot.get("candidate_id"),
            "job_id": str(application.job_id),
            "answers": answers,
            "resume_status": snapshot.get("resume_status"),
        }

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
        missing = []
        for field in schema.get("fields", []):
            if field.get("required") and not (payload.get("answers") or {}).get(field["id"]):
                missing.append(field["id"])
        return {"ok": not missing, "missing": missing}

    def submit(self, application: Any, payload: dict[str, Any], session: Session) -> SubmitResult:
        job = session.get(Job, application.job_id)
        if job is None or not self.supports(job):
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="permanent",
                detail="Job not eligible for OpenJobClaw in-platform submit",
            )

        candidate_id = payload.get("candidate_id")
        candidate = None
        if candidate_id:
            from uuid import UUID

            try:
                candidate = session.get(Candidate, UUID(str(candidate_id)))
            except Exception:  # noqa: BLE001
                candidate = None
        if candidate is None:
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="permanent",
                detail="Candidate snapshot missing",
            )

        existing = session.scalar(
            select(AtsApplication).where(
                AtsApplication.job_id == job.id,
                AtsApplication.candidate_id == candidate.id,
            )
        )
        if existing is not None:
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="duplicate",
                detail="ATS application already exists",
                evidence={"provider_application_id": str(existing.id)},
            )

        row = AtsApplication(
            id=uuid4(),
            organization_id=job.organization_id,
            job_id=job.id,
            candidate_id=candidate.id,
            application_id=application.id,
            stage="applied",
            fit_snapshot={"source": "autonomous_apply", "adapter": self.adapter_id},
            tags=[],
            notes=[],
        )
        session.add(row)
        session.add(
            AtsStageHistory(
                id=uuid4(),
                ats_application_id=row.id,
                from_stage=None,
                to_stage="applied",
                note="Submitted via OpenJobClaw in-platform adapter",
            )
        )
        emit_marketplace_event(
            session,
            event_name="applicant_received",
            actor_type="system",
            actor_id="autonomous_apply",
            organization_id=job.organization_id,
            job_id=job.id,
            candidate_id=candidate.id,
            idempotency_key=f"ats_auto:{row.id}",
            properties={"adapter": self.adapter_id},
        )
        emit_marketplace_event(
            session,
            event_name="application_submitted",
            actor_type="candidate",
            actor_id=str(candidate.id),
            organization_id=job.organization_id,
            job_id=job.id,
            candidate_id=candidate.id,
            idempotency_key=f"app_submitted_auto:{application.id}",
            properties={"adapter": self.adapter_id},
        )
        try:
            # Nested savepoint so a uniqueness race does not abort the outer application txn.
            with session.begin_nested():
                session.flush()
        except IntegrityError:
            # Concurrent worker lost the race — treat as duplicate, do not invent success.
            dup = session.scalar(
                select(AtsApplication).where(
                    AtsApplication.job_id == job.id,
                    AtsApplication.candidate_id == candidate.id,
                )
            )
            return SubmitResult(
                ok=False,
                confirmation="unknown",
                error_class="duplicate",
                detail="Concurrent duplicate blocked by unique constraint",
                evidence={"provider_application_id": str(dup.id) if dup else None},
            )
        return SubmitResult(
            ok=True,
            confirmation="accepted",
            evidence={
                "provider": "hireasian",
                "provider_job_id": str(job.id),
                "provider_application_id": str(row.id),
                "received_at": datetime.now(timezone.utc).isoformat(),
            },
        )

    def retrieve_submission_status(self, reference: str, session: Session) -> dict[str, Any]:
        from uuid import UUID

        try:
            row = session.get(AtsApplication, UUID(reference))
        except Exception:  # noqa: BLE001
            return {"found": False}
        if row is None:
            return {"found": False}
        return {"found": True, "stage": row.stage, "id": str(row.id)}

    def handle_rate_limit(self, response: Any) -> dict[str, Any]:
        return {"retry_after_seconds": 0, "retryable": False}

    def classify_error(self, response: Any) -> str:
        return "permanent"
