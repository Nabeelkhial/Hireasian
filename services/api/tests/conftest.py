# Ensures app package is importable when pytest runs from services/api
import os

import pytest

# Avoid shared in-process rate-limit windows tripping suite runs
os.environ.setdefault("HIREASIAN_DISABLE_RATE_LIMIT", "1")
os.environ.setdefault("TYPESENSE_ENABLED", "0")

# Ensure marketplace / AI usage / auth token models are registered on Base.metadata for create_all
import app.models.marketplace  # noqa: F401
import app.models.ai_usage  # noqa: F401
import app.models.auth_token  # noqa: F401
import app.models.refresh_session  # noqa: F401
import app.models.notification  # noqa: F401
from app.models.ats import AtsInterview  # noqa: F401
from app.models.employer import OrganizationDeletionRequest  # noqa: F401
from app.models.autonomous_apply import (  # noqa: F401
    ApplicationAttempt,
    ApplicationCampaign,
    AutonomousApplyConsent,
)
from app.models.resume_intelligence import ResumeAnalysisSnapshot  # noqa: F401
from app.models.job_resume_intelligence import JobResumeAnalysisSnapshot  # noqa: F401
from app.models.interview_intelligence import InterviewMockAnswer, InterviewMockSession  # noqa: F401



@pytest.fixture(autouse=True)
def _fresh_llm_circuit_breaker():
    # The breaker is process-wide; failures simulated in one test must not open it for the next.
    from app.modules.llm.cache import clear_local
    from app.modules.llm.provider import reset_breakers

    reset_breakers()
    clear_local()  # cached model answers must not leak between tests either
    yield
    reset_breakers()
    clear_local()
