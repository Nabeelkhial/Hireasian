"""ATS adapter registry."""

from __future__ import annotations

from typing import Any

from app.modules.autonomous_apply.adapters.base import Capability
from app.modules.autonomous_apply.adapters.browser import BrowserPermittedAdapter
from app.modules.autonomous_apply.adapters.browser_form import BrowserFormAdapter
from app.modules.autonomous_apply.adapters.greenhouse import GreenhouseAdapter
from app.modules.autonomous_apply.adapters.hireasian import HireAsianInPlatformAdapter
from app.modules.autonomous_apply.adapters.lever import LeverAdapter
from app.modules.autonomous_apply.adapters.sandbox_ats import SandboxAtsAdapter

_ADAPTERS = {
    HireAsianInPlatformAdapter.adapter_id: HireAsianInPlatformAdapter(),
    GreenhouseAdapter.adapter_id: GreenhouseAdapter(),
    LeverAdapter.adapter_id: LeverAdapter(),
    BrowserPermittedAdapter.adapter_id: BrowserPermittedAdapter(),
    BrowserFormAdapter.adapter_id: BrowserFormAdapter(),
    SandboxAtsAdapter.adapter_id: SandboxAtsAdapter(),
}


def list_capabilities() -> list[dict[str, Any]]:
    return [a.capability().as_dict() | {"adapter_id": aid} for aid, a in _ADAPTERS.items()]


def get_adapter(adapter_id: str):
    return _ADAPTERS.get(adapter_id)


def select_adapter(job: Any, *, allowed_channels: list[str] | None = None):
    """Pick first supporting adapter whose channel is allowed by consent."""
    allowed = set(allowed_channels or [])
    # Prefer in-platform, then partner ids matching job source; browser never auto-selected.
    order = [
        "hireasian_inplatform",
        "sandbox_ats",
        "browser_form",  # public hosted forms; needs the candidate to authorise this channel
        "greenhouse",
        "lever",
    ]
    for aid in order:
        if allowed and aid not in allowed:
            continue
        adapter = _ADAPTERS[aid]
        if adapter.supports(job):
            return adapter
    return None


def assisted_fallback_reason(job: Any) -> str:
    src = str(getattr(job, "source", "") or "")
    if getattr(job, "ownership", None) == "employer":
        return "Use OpenJobClaw in-platform channel (enable in consent)."
    if src.lower() in ("greenhouse", "lever", "ashby", "smartrecruiters"):
        return (
            f"{src} submission requires employer-issued API credentials. "
            "Assisted WebView remains available."
        )
    return "No authorized automated adapter for this job. Assisted apply is available."
