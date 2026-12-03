"""Marketplace event taxonomy v1 — stable names for funnel analytics.

Rules:
- Never put email, name, resume text, phone, or work-auth details in properties.
- job_viewed ≠ application_*; shortlist ≠ interview; offer ≠ hire.
"""

from __future__ import annotations

EVENT_VERSION = "marketplace-1.0"

CANDIDATE_EVENTS = frozenset(
    {
        "candidate_registered",
        "onboarding_completed",
        "resume_uploaded",
        "profile_completed",
        "discoverability_enabled",
        "job_viewed",
        "job_saved",
        "job_swiped",
        "application_started",
        "application_submitted",
        "application_withdrawn",
    }
)

EMPLOYER_EVENTS = frozenset(
    {
        "employer_registered",
        "organization_created",
        "organization_verified",
        "job_created",
        "job_published",
        "applicant_received",
        "applicant_reviewed",
        "candidate_shortlisted",
        "interview_scheduled",
        "offer_created",
        "candidate_hired",
    }
)

ALL_EVENTS = CANDIDATE_EVENTS | EMPLOYER_EVENTS

# ATS stage → marketplace event (only explicit human advances)
ATS_STAGE_EVENTS = {
    "under_review": "applicant_reviewed",
    "shortlisted": "candidate_shortlisted",
    "interview": "interview_scheduled",
    "offer": "offer_created",
    "hired": "candidate_hired",
}

BLOCKED_PROPERTY_KEYS = frozenset(
    {
        "email",
        "name",
        "first",
        "last",
        "phone",
        "resume",
        "resume_text",
        "password",
        "token",
        "work_auth",
        "work_authorization",
        "right_to_work",
        "amount",
        "salary",
    }
)
