"""Persist CPI snapshots and candidate-owned development plans."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.models.career_potential import CareerDevelopmentPlan, CareerPotentialSnapshot
from app.modules.career_potential.analyze import analyze_career_potential
from app.modules.career_potential.versions import (
    ENGINE_VERSION,
    OCCUPATION_PACK_VERSION,
    PATHWAY_RULESET_VERSION,
    READINESS_VERSION,
)
from app.modules.resume_intelligence_v2.analyze import facts_fingerprint
from app.modules.resume_intelligence_v2.versions import TAXONOMY_PACK_VERSION


def _recency():
    return (CareerPotentialSnapshot.created_at.desc(), CareerPotentialSnapshot.id.desc())


def snapshot_public(row: CareerPotentialSnapshot) -> dict[str, Any]:
    data = dict(row.result or {})
    data["snapshot_id"] = str(row.id)
    data["candidate_id"] = str(row.candidate_id)
    data["stored_at"] = row.created_at.isoformat() if row.created_at else None
    data["source_facts_revision"] = row.source_facts_revision
    data["status"] = row.status
    return data


def get_snapshot_for_candidate(
    session: Session, candidate: Candidate, snapshot_id: UUID
) -> CareerPotentialSnapshot | None:
    return session.scalar(
        select(CareerPotentialSnapshot).where(
            CareerPotentialSnapshot.id == snapshot_id,
            CareerPotentialSnapshot.candidate_id == candidate.id,
        )
    )


def list_snapshots(
    session: Session, candidate: Candidate, *, limit: int = 20
) -> list[CareerPotentialSnapshot]:
    lim = max(1, min(int(limit), 100))
    return list(
        session.scalars(
            select(CareerPotentialSnapshot)
            .where(CareerPotentialSnapshot.candidate_id == candidate.id)
            .order_by(*_recency())
            .limit(lim)
        ).all()
    )


def analyze_and_store(
    session: Session, candidate: Candidate, *, force: bool = False
) -> CareerPotentialSnapshot:
    fp = facts_fingerprint(candidate.resume_facts or [])
    if not force:
        existing = session.scalar(
            select(CareerPotentialSnapshot)
            .where(
                CareerPotentialSnapshot.candidate_id == candidate.id,
                CareerPotentialSnapshot.source_facts_revision == fp,
                CareerPotentialSnapshot.engine_version == ENGINE_VERSION,
                CareerPotentialSnapshot.occupation_pack_version == OCCUPATION_PACK_VERSION,
                CareerPotentialSnapshot.pathway_ruleset_version == PATHWAY_RULESET_VERSION,
            )
            .order_by(*_recency())
            .limit(1)
        )
        if existing is not None:
            return existing

    payload = analyze_career_potential(
        facts=candidate.resume_facts or [],
        candidate_key=str(candidate.id),
    )
    row = CareerPotentialSnapshot(
        id=uuid4(),
        candidate_id=candidate.id,
        engine_version=ENGINE_VERSION,
        pathway_ruleset_version=PATHWAY_RULESET_VERSION,
        occupation_pack_version=OCCUPATION_PACK_VERSION,
        readiness_version=READINESS_VERSION,
        taxonomy_pack_version=TAXONOMY_PACK_VERSION,
        source_facts_revision=fp,
        status="complete",
        result=payload,
    )
    session.add(row)
    session.flush()
    return row


def plan_public(row: CareerDevelopmentPlan) -> dict[str, Any]:
    return {
        "plan_id": str(row.id),
        "candidate_id": str(row.candidate_id),
        "snapshot_id": str(row.snapshot_id) if row.snapshot_id else None,
        "pathway_id": row.pathway_id,
        "title": row.title,
        "status": row.status,
        "horizon": row.horizon,
        "body": row.body or {},
        "revision_history": row.revision_history or [],
        "notes": row.notes,
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "note": "Plan is candidate-owned. Does not modify resume facts automatically.",
    }


def get_plan_for_candidate(
    session: Session, candidate: Candidate, plan_id: UUID
) -> CareerDevelopmentPlan | None:
    return session.scalar(
        select(CareerDevelopmentPlan).where(
            CareerDevelopmentPlan.id == plan_id,
            CareerDevelopmentPlan.candidate_id == candidate.id,
        )
    )


def list_plans(
    session: Session, candidate: Candidate, *, limit: int = 50
) -> list[CareerDevelopmentPlan]:
    lim = max(1, min(int(limit), 100))
    return list(
        session.scalars(
            select(CareerDevelopmentPlan)
            .where(CareerDevelopmentPlan.candidate_id == candidate.id)
            .order_by(CareerDevelopmentPlan.updated_at.desc())
            .limit(lim)
        ).all()
    )


def create_plan(
    session: Session,
    candidate: Candidate,
    *,
    pathway_id: str,
    title: str,
    horizon: str,
    body: dict[str, Any] | None,
    snapshot_id: UUID | None,
) -> CareerDevelopmentPlan:
    if horizon not in ("short", "medium", "long"):
        raise ValueError("horizon must be short, medium, or long")
    now = datetime.now(timezone.utc).isoformat()
    body = dict(body or {})
    body.setdefault("goals", [])
    body.setdefault("milestones", [])
    body.setdefault("activities", [])
    body.setdefault("evidence", [])
    body.setdefault("baseline", {})
    row = CareerDevelopmentPlan(
        id=uuid4(),
        candidate_id=candidate.id,
        snapshot_id=snapshot_id,
        pathway_id=pathway_id.strip(),
        title=(title or pathway_id).strip()[:200],
        status="active",
        horizon=horizon,
        body=body,
        revision_history=[{"at": now, "event": "created", "pathway_id": pathway_id}],
    )
    session.add(row)
    session.flush()
    return row


def update_plan(
    session: Session,
    candidate: Candidate,
    plan: CareerDevelopmentPlan,
    *,
    title: str | None = None,
    status: str | None = None,
    horizon: str | None = None,
    pathway_id: str | None = None,
    body: dict[str, Any] | None = None,
    notes: str | None = None,
) -> CareerDevelopmentPlan:
    if plan.candidate_id != candidate.id:
        raise PermissionError("not owner")
    history = list(plan.revision_history or [])
    now = datetime.now(timezone.utc).isoformat()
    changes: dict[str, Any] = {}
    if title is not None:
        plan.title = title.strip()[:200]
        changes["title"] = plan.title
    if status is not None:
        if status not in ("active", "completed", "archived"):
            raise ValueError("invalid status")
        plan.status = status
        changes["status"] = status
    if horizon is not None:
        if horizon not in ("short", "medium", "long"):
            raise ValueError("invalid horizon")
        plan.horizon = horizon
        changes["horizon"] = horizon
    if pathway_id is not None:
        plan.pathway_id = pathway_id.strip()
        changes["pathway_id"] = plan.pathway_id
    if body is not None:
        plan.body = body
        changes["body_keys"] = sorted(body.keys())
    if notes is not None:
        plan.notes = notes
        changes["notes"] = True
    if changes:
        history.append({"at": now, "event": "updated", "changes": changes})
        plan.revision_history = history
        plan.updated_at = datetime.now(timezone.utc)
    session.add(plan)
    session.flush()
    return plan


def add_milestone(
    session: Session,
    candidate: Candidate,
    plan: CareerDevelopmentPlan,
    *,
    title: str,
    due: str | None = None,
    horizon_bucket: str | None = None,
) -> CareerDevelopmentPlan:
    if plan.candidate_id != candidate.id:
        raise PermissionError("not owner")
    body = dict(plan.body or {})
    milestones = list(body.get("milestones") or [])
    mid = f"ms_{uuid4().hex[:10]}"
    milestones.append(
        {
            "milestone_id": mid,
            "title": title.strip()[:200],
            "due": due,
            "horizon_bucket": horizon_bucket or plan.horizon,
            "status": "open",
            "completed_at": None,
        }
    )
    body["milestones"] = milestones
    history = list(plan.revision_history or [])
    history.append(
        {
            "at": datetime.now(timezone.utc).isoformat(),
            "event": "milestone_added",
            "milestone_id": mid,
        }
    )
    plan.body = body
    plan.revision_history = history
    plan.updated_at = datetime.now(timezone.utc)
    session.add(plan)
    session.flush()
    return plan
