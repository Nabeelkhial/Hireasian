"""Resume Intelligence V2 — deterministic foundation (Step 3)."""

from app.modules.resume_intelligence_v2.analyze import analyze_resume_intelligence, facts_fingerprint
from app.modules.resume_intelligence_v2.versions import ENGINE_VERSION, RULESET_VERSION

__all__ = [
    "ENGINE_VERSION",
    "RULESET_VERSION",
    "analyze_resume_intelligence",
    "facts_fingerprint",
]
