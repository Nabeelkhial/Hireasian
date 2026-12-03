"""Allowlisted AI tools — every invocation requires ToolAuthContext authorization.

No direct SQL, no arbitrary URL fetch, no unrestricted external APIs.
Consequential actions (send offer, reject, hire) are not exposed.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

_MAX_TOOL_ITERATIONS = 4


def max_tool_iterations() -> int:
    return _MAX_TOOL_ITERATIONS


@dataclass
class ToolAuthContext:
    """Authorization boundary for tool calls."""

    session: Session
    actor_type: str  # candidate | employer | ops
    candidate_id: UUID | None = None
    organization_id: UUID | None = None
    owner_key: str | None = None
    user_id: str | None = None
    allowed_tools: set[str] = field(default_factory=set)


# OpenAI-compatible tool schemas (subset used by Groq/Qwen)
TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "retrieve_candidate_profile",
            "description": "Retrieve the authorized candidate's own scrubbed intelligence profile.",
            "parameters": {"type": "object", "properties": {}, "additionalProperties": False},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_job_details",
            "description": "Retrieve public job details by job_id.",
            "parameters": {
                "type": "object",
                "properties": {"job_id": {"type": "string"}},
                "required": ["job_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_match_explanation",
            "description": "Explain match-1.0 fit for the authorized candidate and a job.",
            "parameters": {
                "type": "object",
                "properties": {"job_id": {"type": "string"}},
                "required": ["job_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_application_status",
            "description": "List application statuses for the authorized candidate only.",
            "parameters": {"type": "object", "properties": {}, "additionalProperties": False},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_candidate_jobs",
            "description": "Recommend jobs for the authorized candidate via match-1.0.",
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {"type": "integer", "minimum": 1, "maximum": 10},
                    "mode": {
                        "type": "string",
                        "enum": ["best", "recent", "skills", "markets", "preferences"],
                    },
                },
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_employer_applicants",
            "description": "List ATS applicants for a job owned by the employer organization.",
            "parameters": {
                "type": "object",
                "properties": {
                    "job_id": {"type": "string"},
                    "limit": {"type": "integer", "minimum": 1, "maximum": 20},
                },
                "required": ["job_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_ats_pipeline",
            "description": "Summarize ATS stage counts for an organization-owned job.",
            "parameters": {
                "type": "object",
                "properties": {"job_id": {"type": "string"}},
                "required": ["job_id"],
                "additionalProperties": False,
            },
        },
    },
]

_CANDIDATE_TOOLS = {
    "retrieve_candidate_profile",
    "retrieve_job_details",
    "retrieve_match_explanation",
    "retrieve_application_status",
    "search_candidate_jobs",
}
_EMPLOYER_TOOLS = {
    "retrieve_job_details",
    "search_employer_applicants",
    "retrieve_ats_pipeline",
}


def default_allowlist(actor_type: str) -> set[str]:
    if actor_type == "candidate":
        return set(_CANDIDATE_TOOLS)
    if actor_type == "employer":
        return set(_EMPLOYER_TOOLS)
    return set()


def _parse_args(raw: Any) -> dict[str, Any]:
    if raw is None or raw == "":
        return {}
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def execute_tool(
    name: str,
    arguments: Any,
    *,
    auth: ToolAuthContext,
) -> dict[str, Any]:
    allowed = auth.allowed_tools or default_allowlist(auth.actor_type)
    if name not in allowed:
        return {"ok": False, "error": "tool_not_allowlisted", "tool": name}
    # Reject unknown / dangerous names even if somehow allowlisted incorrectly
    known = {t["function"]["name"] for t in TOOL_DEFINITIONS}
    if name not in known:
        return {"ok": False, "error": "unknown_tool", "tool": name}

    args = _parse_args(arguments)
    # Strict: reject unexpected keys beyond schema loosely by length
    if len(json.dumps(args)) > 2000:
        return {"ok": False, "error": "arguments_too_large"}

    try:
        if name == "retrieve_candidate_profile":
            return _tool_candidate_profile(auth)
        if name == "retrieve_job_details":
            return _tool_job_details(auth, args.get("job_id"))
        if name == "retrieve_match_explanation":
            return _tool_match(auth, args.get("job_id"))
        if name == "retrieve_application_status":
            return _tool_applications(auth)
        if name == "search_candidate_jobs":
            return _tool_search_jobs(auth, args)
        if name == "search_employer_applicants":
            return _tool_employer_applicants(auth, args)
        if name == "retrieve_ats_pipeline":
            return _tool_ats_pipeline(auth, args.get("job_id"))
    except PermissionError as exc:
        return {"ok": False, "error": "forbidden", "detail": str(exc)}
    except ValueError as exc:
        return {"ok": False, "error": "invalid_arguments", "detail": str(exc)}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": "tool_failed", "detail": str(exc)[:200]}

    return {"ok": False, "error": "unhandled_tool", "tool": name}


def _require_candidate(auth: ToolAuthContext):
    if auth.actor_type != "candidate" or auth.candidate_id is None:
        raise PermissionError("candidate auth required")
    from app.models.candidate import Candidate

    cand = auth.session.get(Candidate, auth.candidate_id)
    if cand is None:
        raise PermissionError("candidate not found")
    return cand


def _tool_candidate_profile(auth: ToolAuthContext) -> dict[str, Any]:
    cand = _require_candidate(auth)
    from app.modules.intelligence.profile import build_candidate_intelligence

    intel = build_candidate_intelligence(
        profile=cand.profile,
        resume_facts=cand.resume_facts,
        resume_document=cand.resume_document,
        resume_status=cand.resume_status,
        country=cand.country,
        updated_at=cand.updated_at,
    )
    # Never include email / secrets
    return {
        "ok": True,
        "data": {
            "completeness": intel.get("completeness"),
            "skill_names": intel.get("skill_names"),
            "roles": intel.get("roles"),
            "seniority": intel.get("seniority"),
            "preferred_cities": intel.get("preferred_cities"),
            "workplace_preferences": intel.get("workplace_preferences"),
            "resume_status": cand.resume_status,
        },
    }


def _parse_uuid(value: Any) -> UUID:
    if not value:
        raise ValueError("job_id required")
    return UUID(str(value))


def _tool_job_details(auth: ToolAuthContext, job_id: Any) -> dict[str, Any]:
    from app.models.job import Job

    job = auth.session.get(Job, _parse_uuid(job_id))
    if job is None or not job.is_active:
        return {"ok": False, "error": "job_not_found"}
    if auth.actor_type == "employer" and auth.organization_id:
        if job.organization_id and job.organization_id != auth.organization_id:
            raise PermissionError("job not in organization")
    return {
        "ok": True,
        "data": {
            "id": str(job.id),
            "title": job.title,
            "company_name": job.company_name,
            "location": job.location,
            "skills": job.skills or [],
            "description_excerpt": (job.description_text or "")[:800],
        },
    }


def _tool_match(auth: ToolAuthContext, job_id: Any) -> dict[str, Any]:
    cand = _require_candidate(auth)
    from app.models.job import Job
    from app.modules.matching.engine import match_job_to_candidate

    job = auth.session.get(Job, _parse_uuid(job_id))
    if job is None:
        return {"ok": False, "error": "job_not_found"}
    expl = match_job_to_candidate(
        job,
        profile=cand.profile,
        facts=cand.resume_facts,
        resume_document=cand.resume_document,
    )
    return {"ok": True, "data": expl.to_dict() if hasattr(expl, "to_dict") else {
        "overall_score": expl.overall_score,
        "algorithm_version": expl.algorithm_version,
        "skills_matched": expl.skills_matched,
        "skills_missing": expl.skills_missing,
        "positive_signals": expl.positive_signals,
        "potential_concerns": expl.potential_concerns,
        "data_limitations": expl.data_limitations,
    }}


def _tool_applications(auth: ToolAuthContext) -> dict[str, Any]:
    _require_candidate(auth)
    if not auth.owner_key:
        raise PermissionError("owner_key required")
    from app.models.application import Application

    apps = list(
        auth.session.scalars(
            select(Application).where(Application.device_id == auth.owner_key).limit(20)
        ).all()
    )
    return {
        "ok": True,
        "data": [
            {
                "job_id": str(a.job_id) if a.job_id else None,
                "status": a.status,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in apps
        ],
    }


def _tool_search_jobs(auth: ToolAuthContext, args: dict[str, Any]) -> dict[str, Any]:
    cand = _require_candidate(auth)
    if not auth.owner_key:
        raise PermissionError("owner_key required")
    from app.modules.matching.recommend import recommend_jobs

    limit = int(args.get("limit") or 5)
    limit = max(1, min(10, limit))
    mode = str(args.get("mode") or "best")
    if mode not in ("best", "recent", "skills", "markets", "preferences"):
        mode = "best"
    items = recommend_jobs(auth.session, cand, owner_key=auth.owner_key, limit=limit, mode=mode)
    return {"ok": True, "data": items}


def _tool_employer_applicants(auth: ToolAuthContext, args: dict[str, Any]) -> dict[str, Any]:
    if auth.actor_type != "employer" or auth.organization_id is None:
        raise PermissionError("employer org auth required")
    from app.models.ats import AtsApplication
    from app.models.job import Job

    job = auth.session.get(Job, _parse_uuid(args.get("job_id")))
    if job is None or job.organization_id != auth.organization_id:
        raise PermissionError("job not in organization")
    limit = max(1, min(20, int(args.get("limit") or 10)))
    rows = list(
        auth.session.scalars(
            select(AtsApplication)
            .where(
                AtsApplication.organization_id == auth.organization_id,
                AtsApplication.job_id == job.id,
            )
            .limit(limit)
        ).all()
    )
    return {
        "ok": True,
        "data": [
            {
                "ats_id": str(a.id),
                "candidate_id": str(a.candidate_id) if a.candidate_id else None,
                "stage": a.stage,
                "fit_score": (a.fit_snapshot or {}).get("overall_score"),
            }
            for a in rows
        ],
    }


def _tool_ats_pipeline(auth: ToolAuthContext, job_id: Any) -> dict[str, Any]:
    if auth.actor_type != "employer" or auth.organization_id is None:
        raise PermissionError("employer org auth required")
    from app.models.ats import AtsApplication
    from app.models.job import Job
    from collections import Counter

    job = auth.session.get(Job, _parse_uuid(job_id))
    if job is None or job.organization_id != auth.organization_id:
        raise PermissionError("job not in organization")
    rows = list(
        auth.session.scalars(
            select(AtsApplication).where(
                AtsApplication.organization_id == auth.organization_id,
                AtsApplication.job_id == job.id,
            )
        ).all()
    )
    counts = Counter(a.stage for a in rows)
    return {"ok": True, "data": {"job_id": str(job.id), "stages": dict(counts), "total": len(rows)}}
