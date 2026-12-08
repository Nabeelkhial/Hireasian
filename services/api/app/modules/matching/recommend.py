"""Explainable job recommendations."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.application import Application
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.swipe import Swipe
from app.modules.matching.engine import MatchExplanation, match_job_to_candidate
from app.modules.matching.rank_additive import shadow_rank


def _exclude_ids(session: Session, owner_key: str) -> set[UUID]:
    swiped = set(
        session.scalars(select(Swipe.job_id).where(Swipe.device_id == owner_key)).all()
    )
    applied = set(
        session.scalars(
            select(Application.job_id).where(Application.device_id == owner_key)
        ).all()
    )
    return swiped | applied


def recommend_jobs(
    session: Session,
    candidate: Candidate,
    *,
    owner_key: str,
    limit: int = 20,
    mode: str = "best",
    shadow_rank_enabled: bool = False,
) -> list[dict[str, Any]]:
    """Return scored recommendations with explanations.

    mode: best | recent | skills | markets | preferences
    """
    exclude = _exclude_ids(session, owner_key)
    stmt = select(Job).where(Job.is_active.is_(True)).order_by(Job.fetched_at.desc()).limit(300)
    jobs = list(session.scalars(stmt).all())
    jobs = [j for j in jobs if j.id not in exclude]

    intel_profile = candidate.profile or {}
    facts = candidate.resume_facts or []
    doc = candidate.resume_document or {}

    prefs_countries = {
        str(x).upper()
        for x in (intel_profile.get("preferred_countries") or intel_profile.get("countries") or [])
        if str(x).strip()
    }
    pref_locations = {
        str(x).lower() for x in (intel_profile.get("locations") or []) if str(x).strip()
    }
    skill_prefs = {
        str(x).lower() for x in (intel_profile.get("skills") or []) if str(x).strip()
    }

    scored: list[tuple[Job, MatchExplanation, str]] = []
    for job in jobs:
        expl = match_job_to_candidate(
            job, profile=intel_profile, facts=facts, resume_document=doc
        )
        reason = "Best overall match"
        if mode == "recent":
            reason = "Recently posted and relevant to your profile"
        elif mode == "skills":
            if not (set(s.lower() for s in expl.skills_matched) or skill_prefs):
                continue
            reason = "Matches your skills"
        elif mode == "markets":
            if prefs_countries and (job.country_code or "").upper() not in prefs_countries:
                if not (
                    (job.workplace_type or "").lower() == "remote"
                    and any("remote" in str(m).lower() for m in (intel_profile.get("workModes") or []))
                ):
                    continue
            reason = "Fits your preferred markets"
        elif mode == "preferences":
            loc_ok = False
            if pref_locations and job.location:
                loc_ok = any(p in job.location.lower() for p in pref_locations)
            if prefs_countries and job.country_code:
                loc_ok = loc_ok or job.country_code.upper() in prefs_countries
            modes = {str(m).lower() for m in (intel_profile.get("workModes") or [])}
            if (job.workplace_type or "").lower() == "remote" and any("remote" in m for m in modes):
                loc_ok = True
            if not loc_ok and (pref_locations or prefs_countries or modes):
                continue
            reason = "Aligns with your career preferences"

        if expl.positive_signals:
            reason = f"{reason}: {expl.positive_signals[0]}"
        scored.append((job, expl, reason))

    if mode == "recent":
        scored.sort(key=lambda t: (t[0].fetched_at or t[0].created_at), reverse=True)
    else:
        scored.sort(
            key=lambda t: (
                t[1].overall_score is not None,
                t[1].overall_score or -1,
                t[0].fetched_at or t[0].created_at,
            ),
            reverse=True,
        )

    out: list[dict[str, Any]] = []
    for job, expl, reason in scored[:limit]:
        out.append(
            {
                "job_id": str(job.id),
                "title": job.title,
                "company_name": job.company_name,
                "location": job.location,
                "country_code": job.country_code,
                "workplace_type": job.workplace_type,
                "department": job.department,
                "published_at": job.published_at.isoformat() if job.published_at else None,
                "fit_score": expl.overall_score,
                "algorithm_version": expl.algorithm_version,
                "reason": reason,
                "positive_signals": expl.positive_signals,
                "potential_concerns": expl.potential_concerns,
                "data_limitations": expl.data_limitations,
                "skills_matched": expl.skills_matched,
                "skills_missing": expl.skills_missing,
            }
        )
        if shadow_rank_enabled:
            out[-1]["shadow_rank"] = shadow_rank(job, expl)
    return out
