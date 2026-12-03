"""Candidate and employer activation checklists — guidance only, no fabricated data."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.ats import AtsApplication
from app.models.candidate import Candidate
from app.models.employer import Organization
from app.models.job import Job
from app.modules.intelligence.profile import build_candidate_intelligence
from app.modules.profile.resume_ready import candidate_has_ready_resume


def candidate_activation(candidate: Candidate) -> dict[str, Any]:
    intel = build_candidate_intelligence(
        profile=candidate.profile,
        resume_facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
        resume_status=candidate.resume_status,
    )
    completeness = int(intel.get("completeness") or 0)
    skills = intel.get("skill_names") or []
    roles = intel.get("roles") or []
    prefs = candidate.profile or {}
    has_prefs = bool(prefs.get("locations") or prefs.get("workModes") or prefs.get("roles"))
    resume_ready = candidate_has_ready_resume(candidate)
    discoverable = bool(candidate.discoverable_to_employers)

    steps = [
        {
            "id": "account",
            "label": "Account created",
            "done": True,
            "required": True,
        },
        {
            "id": "resume",
            "label": "Resume ready (confirmed experience + skills)",
            "done": resume_ready,
            "required": True,
            "guidance": None if resume_ready else "Upload or confirm resume facts to unlock better matches",
        },
        {
            "id": "skills",
            "label": "Skills on profile",
            "done": len(skills) >= 3,
            "required": True,
            "guidance": None if len(skills) >= 3 else "Add at least 3 skills you want employers to see",
        },
        {
            "id": "preferences",
            "label": "Job preferences (location / work mode / roles)",
            "done": has_prefs,
            "required": True,
            "guidance": None if has_prefs else "Set markets and work modes — required for recommendations",
        },
        {
            "id": "roles",
            "label": "Target roles",
            "done": len(roles) >= 1,
            "required": False,
        },
        {
            "id": "discoverability",
            "label": "Discoverable to employers (optional)",
            "done": discoverable,
            "required": False,
            "guidance": (
                "Optional. You can browse and apply without enabling discoverability."
                if not discoverable
                else "Enabled — employers may find your anonymized card"
            ),
            "pressure": False,
        },
    ]
    required_done = sum(1 for s in steps if s["required"] and s["done"])
    required_total = sum(1 for s in steps if s["required"])
    onboarding_completed = required_done >= required_total
    profile_completed = resume_ready and len(skills) >= 3 and has_prefs

    return {
        "completeness_score": completeness,
        "onboarding_completed": onboarding_completed,
        "profile_completed": profile_completed,
        "discoverable_to_employers": discoverable,
        "discoverability_optional": True,
        "steps": steps,
        "resume_quality": {
            "status": candidate.resume_status,
            "skills_extracted": len(skills),
            "roles_extracted": len(roles),
            "note": "Feedback is based on confirmed facts only — not a hire chance",
        },
    }


def employer_activation(session: Session, *, organization_id: UUID) -> dict[str, Any]:
    org = session.get(Organization, organization_id)
    if org is None:
        return {"error": "Organization not found"}

    jobs = list(
        session.scalars(
            select(Job).where(Job.organization_id == organization_id, Job.ownership == "employer")
        ).all()
    )
    published = [j for j in jobs if j.posting_status == "published" and j.is_active]
    drafts = [j for j in jobs if j.posting_status == "draft"]
    pending = [j for j in jobs if j.posting_status == "pending_review"]
    ats_count = int(
        session.scalar(
            select(func.count()).where(AtsApplication.organization_id == organization_id)
        )
        or 0
    )
    shortlisted = int(
        session.scalar(
            select(func.count()).where(
                AtsApplication.organization_id == organization_id,
                AtsApplication.stage == "shortlisted",
            )
        )
        or 0
    )
    interviewed = int(
        session.scalar(
            select(func.count()).where(
                AtsApplication.organization_id == organization_id,
                AtsApplication.stage == "interview",
            )
        )
        or 0
    )
    hired = int(
        session.scalar(
            select(func.count()).where(
                AtsApplication.organization_id == organization_id,
                AtsApplication.stage == "hired",
            )
        )
        or 0
    )

    verified = org.verification_status == "verified"
    steps = [
        {
            "id": "org_setup",
            "label": "Organization profile",
            "done": bool(org.name and (org.website or org.industry or org.headquarters)),
            "guidance": "Add website, industry, and headquarters",
        },
        {
            "id": "verification",
            "label": "Organization verification",
            "done": verified,
            "status": org.verification_status,
            "guidance": (
                None
                if verified
                else "Submit a verification application — corporate email alone is not enough"
            ),
        },
        {
            "id": "first_job",
            "label": "Create first job draft",
            "done": len(jobs) > 0,
            "count": len(jobs),
        },
        {
            "id": "publish",
            "label": "Publish a job",
            "done": len(published) > 0,
            "pending_review": len(pending),
            "drafts": len(drafts),
            "guidance": (
                "Unverified orgs go to pending_review — not auto-published"
                if not verified and not published
                else None
            ),
        },
        {
            "id": "review_applicants",
            "label": "Review applicants",
            "done": ats_count > 0,
            "count": ats_count,
            "empty_state": "No applicants yet — do not invent candidates",
        },
        {
            "id": "shortlist",
            "label": "Shortlist a candidate",
            "done": shortlisted > 0,
            "count": shortlisted,
        },
        {
            "id": "interview",
            "label": "Move candidate to interview",
            "done": interviewed > 0,
            "count": interviewed,
            "note": "Human-controlled stage only",
        },
        {
            "id": "hire",
            "label": "Record a hire",
            "done": hired > 0,
            "count": hired,
        },
    ]
    return {
        "organization_id": str(organization_id),
        "verification_status": org.verification_status,
        "steps": steps,
        "next_step": next((s["id"] for s in steps if not s["done"]), None),
    }
