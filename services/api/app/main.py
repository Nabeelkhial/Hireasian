import os
from contextlib import asynccontextmanager

# Resolve hireasian_ingestion before any router that imports it (admin_ops).
from app.bootstrap_path import ensure_ingestion_on_path

ensure_ingestion_on_path()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.middleware.request_context import RequestContextMiddleware
from app.middleware.security import GlobalRateLimitMiddleware, SecurityHeadersMiddleware
from app.production_guard import validate_production_config

from app.api.v1 import (
    admin_ops,
    applications,
    auth,
    autonomous_apply,
    employer,
    marketplace,
    notifications,
    openui,
    entitlements,
    health,
    intelligence,
    interview_prep,
    jobs,
    resumes,
    saved,
    screening_answers,
    swipes,
    webhooks,
)
from app.db import make_engine
from app.models import (  # noqa: F401
    Application,
    Base,
    Candidate,
    CompanyBoard,
    IngestionSyncRun,
    Job,
    JobReport,
    JobSource,
    Swipe,
)
from app.models.ai_chat import AiConversation, AiMessage  # noqa: F401
from app.models.ats import (  # noqa: F401
    AtsApplication,
    AtsInterview,
    AtsStageHistory,
    EmployerAnalyticsEvent,
    EmployerMessage,
)
from app.models.notification import Notification, NotificationPreference  # noqa: F401
from app.models.employer import (  # noqa: F401
    EmployerUser,
    HiringAgentCredential,
    Organization,
    OrganizationAuditLog,
    OrganizationDeletionRequest,
    OrganizationInvite,
    OrganizationMembership,
)
from app.models.marketplace import (  # noqa: F401
    MarketplaceEvent,
    OrganizationVerificationApplication,
)
from app.models.autonomous_apply import (  # noqa: F401
    ApplicationAttempt,
    ApplicationCampaign,
    AutonomousApplyConsent,
)
from app.models.refresh_session import RefreshSession  # noqa: F401
from app.models.interview_intelligence import (  # noqa: F401
    InterviewMockAnswer,
    InterviewMockSession,
)
from app.models.screening_answer import CandidateScreeningAnswer  # noqa: F401

from app.platform.outbox import Outbox  # noqa: F401 — register metadata after Base

# Register in-process workflow handlers
import app.workflows  # noqa: F401


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Refuse production boot with placeholder JWT / missing DB / wildcard CORS.
    validate_production_config(exit_on_failure=True)
    # Local SQLite / first-boot: ensure tables exist (Alembic still preferred for Postgres).
    Base.metadata.create_all(bind=make_engine())
    yield


app = FastAPI(title="OpenJobClaw API", version="0.1.0", lifespan=lifespan)

_cors = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081,http://127.0.0.1:8081",
)
_cors_origins = [o.strip() for o in _cors.split(",") if o.strip()]
# Last added = outermost. Request context → rate limit → security → CORS so
# unhandled 500s still get Access-Control-* (browser otherwise reports Failed to fetch).
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(GlobalRateLimitMiddleware)
app.add_middleware(RequestContextMiddleware)
# Never silently widen to "*" — empty CORS_ORIGINS means "no browser origins".
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-Id"],  # so web clients can show an error reference
)
app.include_router(health.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(jobs.router, prefix="/api/v1")
app.include_router(swipes.router, prefix="/api/v1")
app.include_router(saved.router, prefix="/api/v1")
app.include_router(applications.router, prefix="/api/v1")
app.include_router(screening_answers.router, prefix="/api/v1")
app.include_router(autonomous_apply.router, prefix="/api/v1")
app.include_router(notifications.router, prefix="/api/v1")
app.include_router(resumes.router, prefix="/api/v1")
app.include_router(entitlements.router, prefix="/api/v1")
app.include_router(intelligence.router, prefix="/api/v1")
app.include_router(interview_prep.router, prefix="/api/v1")
app.include_router(employer.router, prefix="/api/v1")
app.include_router(marketplace.router, prefix="/api/v1")
app.include_router(admin_ops.router, prefix="/api/v1")
app.include_router(webhooks.router, prefix="/api/v1")
app.include_router(openui.router, prefix="/api/v1")
