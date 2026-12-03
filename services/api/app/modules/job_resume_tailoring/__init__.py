"""Job-specific resume tailoring (Step 6.5) — candidate-controlled versions."""

from app.modules.job_resume_tailoring.versions import (
    SUGGESTION_RULESET_VERSION,
    TAILORING_ENGINE_VERSION,
)

__all__ = ["TAILORING_ENGINE_VERSION", "SUGGESTION_RULESET_VERSION"]
