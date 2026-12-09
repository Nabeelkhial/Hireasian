"""Provider-independent ATS adapter contract."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol


@dataclass
class Capability:
    provider: str
    discovery: bool
    schema: bool
    submission: bool
    confirmation: bool
    auth: str
    browser_required: bool = False
    rate_limit: str = "none"
    notes: str = ""

    def as_dict(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "discovery": self.discovery,
            "schema": self.schema,
            "submission": self.submission,
            "confirmation": self.confirmation,
            "auth": self.auth,
            "browser_required": self.browser_required,
            "rate_limit": self.rate_limit,
            "notes": self.notes,
        }


@dataclass
class SubmitResult:
    ok: bool
    confirmation: str  # accepted | pending | unknown | dry_run
    evidence: dict[str, Any] = field(default_factory=dict)
    error_class: str | None = None
    detail: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "confirmation": self.confirmation,
            "evidence": self.evidence,
            "error_class": self.error_class,
            "detail": self.detail,
        }


class AtsAdapter(Protocol):
    adapter_id: str

    def capability(self) -> Capability: ...

    def supports(self, job: Any) -> bool: ...

    def get_application_schema(self, job: Any) -> dict[str, Any]: ...

    def prepare_submission(
        self, application: Any, snapshot: dict[str, Any], answers: dict[str, Any]
    ) -> dict[str, Any]: ...

    def validate_submission(self, payload: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]: ...

    def submit(self, application: Any, payload: dict[str, Any], session: Any) -> SubmitResult: ...

    def retrieve_submission_status(self, reference: str, session: Any) -> dict[str, Any]: ...

    def handle_rate_limit(self, response: Any) -> dict[str, Any]: ...

    def classify_error(self, response: Any) -> str: ...
