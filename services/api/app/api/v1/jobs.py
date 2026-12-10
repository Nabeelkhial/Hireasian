from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.auth import get_optional_candidate, owner_key_from_headers  # owner_key used by report + exclude_swiped
from app.db import get_session
from app.models.candidate import Candidate
from app.models.job import Job
from app.models.job_report import JobReport
from app.models.swipe import Swipe
from app.modules.analytics import capture
from app.modules.matching.score import score_for_candidate
from app.modules.search.jobs_index import search_jobs
from app.platform.outbox import enqueue_outbox

router = APIRouter(tags=["jobs"])


class FitFactorOut(BaseModel):
    label: str
    note: str
    pct: int
    color: str


# Newest posting first: fetched_at is "last synced", identical for a whole board.
# Undated jobs go last so "synced today" can't pose as "posted today".
_RECENT = (Job.published_at.desc().nulls_last(), Job.fetched_at.desc())


class JobOut(BaseModel):
    """List card payload. Core fields stable; marketplace fields optional."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    company_name: str
    location: str | None
    apply_url: str
    source: str
    fit_score: int | None = None
    fit_factors: list[FitFactorOut] | None = None
    # Phase 6 presentation (honest unknowns → null)
    workplace_type: str | None = None
    employment_type: str | None = None
    seniority: str | None = None
    skills: list[str] | None = None
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    salary_period: str | None = None
    department: str | None = None
    country_code: str | None = None
    city: str | None = None
    remote_scope: str | None = None
    status: str | None = None
    fetched_at: datetime | None = None
    last_verified_at: datetime | None = None
    published_at: datetime | None = None
    source_attribution: str | None = None
    location_confidence: int | None = None
    ownership: str | None = None
    # Honest channel hint for UI — not a guarantee of autonomous eligibility.
    application_channel_hint: str | None = None
    # First ~280 chars of the posting for list cards; full text stays on detail.
    summary: str | None = None


class JobDetailOut(JobOut):
    description_text: str | None = None
    location_provenance: str | None = None
    eligible_countries: list[str] | None = None
    company_industry: str | None = None
    experience_level: str | None = None


class JobsListResponse(BaseModel):
    data: list[JobOut]
    meta: dict[str, Any]


class JobDetailResponse(BaseModel):
    data: JobDetailOut


def _attribution(row: Job) -> str:
    if row.source == "remoteok":
        return "Remote OK"
    return row.source.replace("_", " ").title()


def _score(row: Job, candidate: Candidate | None) -> tuple[int | None, list[FitFactorOut] | None]:
    if candidate is None:
        return None, None
    result = score_for_candidate(
        row,
        profile=candidate.profile,
        facts=candidate.resume_facts,
        resume_document=candidate.resume_document,
    )
    factors = [
        FitFactorOut(label=f.label, note=f.note, pct=f.pct, color=f.color) for f in result.factors
    ]
    # Incomplete profile → display null rather than implying unqualified
    score = result.fit_score
    if score == 0 and all(f.pct == 0 for f in result.factors):
        return None, factors
    return score, factors


def _channel_hint(row: Job) -> str:
    """Disclose likely apply path without claiming universal auto-apply."""
    ownership = (row.ownership or "").lower()
    source = (row.source or "").lower()
    if ownership == "employer" or source in ("hireasian", "hireasian_employer"):
        return "hireasian_inplatform_possible"
    if source in ("greenhouse", "lever", "ashby", "smartrecruiters"):
        return "external_assisted_or_blocked"
    return "assisted_external"


def _to_list_item(row: Job, candidate: Candidate | None) -> JobOut:
    score, factors = _score(row, candidate)
    skills = row.skills if isinstance(row.skills, list) else None
    return JobOut(
        id=row.id,
        title=row.title,
        company_name=row.company_name,
        location=row.location,
        apply_url=row.apply_url,
        source=row.source,
        fit_score=score,
        fit_factors=factors,
        workplace_type=row.workplace_type,
        employment_type=row.employment_type,
        seniority=row.seniority,
        skills=skills,
        salary_min=row.salary_min,
        salary_max=row.salary_max,
        salary_currency=row.salary_currency,
        salary_period=row.salary_period,
        department=row.department,
        country_code=row.country_code,
        city=row.city,
        remote_scope=row.remote_scope,
        status=row.status,
        fetched_at=row.fetched_at,
        last_verified_at=row.last_verified_at,
        published_at=row.published_at,
        source_attribution=_attribution(row),
        location_confidence=row.location_confidence,
        ownership=row.ownership,
        application_channel_hint=_channel_hint(row),
        summary=" ".join((row.description_text or "").split())[:280] or None,
    )


def _to_detail(row: Job, candidate: Candidate | None) -> JobDetailOut:
    base = _to_list_item(row, candidate)
    return JobDetailOut(
        **base.model_dump(),
        description_text=row.description_text,
        location_provenance=row.location_provenance,
        eligible_countries=row.eligible_countries if isinstance(row.eligible_countries, list) else None,
        company_industry=row.company_industry,
        experience_level=row.experience_level,
    )


def _apply_job_filters(
    stmt,
    *,
    country_code: str | None,
    workplace_type: str | None,
    employment_type: str | None,
    seniority: str | None,
    salary_min: float | None,
    salary_max: float | None,
    salary_currency: str | None,
    city: str | None,
    company: str | None,
    industry: str | None,
    posted_after: datetime | None,
    skills: list[str] | None,
):
    if country_code:
        stmt = stmt.where(Job.country_code == country_code.upper())
    if workplace_type:
        stmt = stmt.where(Job.workplace_type == workplace_type)
    if employment_type:
        stmt = stmt.where(Job.employment_type == employment_type)
    if seniority:
        stmt = stmt.where(Job.seniority == seniority)
    if salary_min is not None:
        stmt = stmt.where(Job.salary_max.is_not(None), Job.salary_max >= salary_min)
    if salary_max is not None:
        stmt = stmt.where(Job.salary_min.is_not(None), Job.salary_min <= salary_max)
    if salary_currency:
        stmt = stmt.where(Job.salary_currency == salary_currency.upper())
    if city:
        stmt = stmt.where(Job.city.ilike(f"%{city.strip()}%"))
    if company:
        stmt = stmt.where(Job.company_name.ilike(f"%{company.strip()}%"))
    if industry:
        stmt = stmt.where(Job.company_industry.ilike(f"%{industry.strip()}%"))
    if posted_after is not None:
        stmt = stmt.where(Job.fetched_at >= posted_after)
    if skills:
        # JSON contains — portable enough for Postgres; SQLite tests may skip skill filter
        for skill in skills[:5]:
            stmt = stmt.where(Job.skills.contains([skill]))
    return stmt


SUPPORTED_FILTERS = [
    "q",
    "country_code",
    "workplace_type",
    "employment_type",
    "seniority",
    "salary_min",
    "salary_max",
    "salary_currency",
    "city",
    "company",
    "industry",
    "skills",
    "posted_after",
    "exclude_swiped",
    "sort",
    "limit",
    "offset",
]


@router.get("/jobs", response_model=JobsListResponse)
def list_jobs(
    session: Session = Depends(get_session),
    candidate: Candidate | None = Depends(get_optional_candidate),
    owner_key: str = Depends(owner_key_from_headers),
    q: str | None = Query(default=None, description="Free-text search"),
    country_code: str | None = Query(default=None),
    workplace_type: str | None = Query(default=None),
    employment_type: str | None = Query(default=None),
    seniority: str | None = Query(default=None),
    salary_min: float | None = Query(default=None, ge=0),
    salary_max: float | None = Query(default=None, ge=0),
    salary_currency: str | None = Query(default=None),
    city: str | None = Query(default=None),
    company: str | None = Query(default=None),
    industry: str | None = Query(default=None),
    skills: str | None = Query(default=None, description="Comma-separated skills"),
    posted_after: datetime | None = Query(default=None),
    exclude_swiped: bool = Query(default=False, description="Omit jobs the candidate already decided"),
    sort: str = Query(default="recent", description="recent | relevance | salary_desc | fit"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> JobsListResponse:
    search_backend = "postgres"
    query = (q or "").strip()
    skill_list = [s.strip().lower() for s in (skills or "").split(",") if s.strip()] or None
    filter_kwargs = {
        "country_code": country_code,
        "workplace_type": workplace_type,
        "employment_type": employment_type,
        "seniority": seniority,
        "salary_min": salary_min,
        "salary_max": salary_max,
        "salary_currency": salary_currency,
        "city": city,
        "company": company,
        "industry": industry,
        "skills": skill_list,
        "posted_after": posted_after.isoformat() if posted_after else None,
    }
    active_filters = {k: v for k, v in filter_kwargs.items() if v is not None}

    exclude_ids: set[UUID] = set()
    if exclude_swiped and owner_key and owner_key != "anonymous":
        # Swipes are keyed by auth_sub / X-Device-Id — not candidate.id
        exclude_ids = set(
            session.scalars(select(Swipe.job_id).where(Swipe.device_id == owner_key)).all()
        )

    ts_sort = {
        "recent": "fetched_at:desc",
        "salary_desc": "salary_max:desc",
        "relevance": "_text_match:desc,fetched_at:desc",
        "fit": "fetched_at:desc",  # fit applied after hydrate
    }.get(sort, "fetched_at:desc")

    page_limit = min(limit + len(exclude_ids), 100) if exclude_ids else limit
    # Company/city free-text: fold into query (exact facet match is too brittle)
    ts_query = query or "*"
    for extra in (company, city):
        if extra and extra.strip():
            ts_query = (
                f"{ts_query} {extra.strip()}".strip()
                if ts_query != "*"
                else extra.strip()
            )
    result = search_jobs(
        q=ts_query,
        limit=page_limit,
        offset=offset if not exclude_ids else 0,
        active_only=True,
        country_code=country_code,
        workplace_type=workplace_type,
        employment_type=employment_type,
        seniority=seniority,
        salary_min=salary_min,
        salary_max=salary_max,
        salary_currency=salary_currency,
        city=None,
        company=None,
        industry=industry,
        skills=skill_list,
        posted_after=posted_after,
        sort_by=ts_sort,
    )

    rows: list[Job]
    total_hint: int | None = None
    if result is not None:
        search_backend = "typesense"
        ids = result["ids"]
        total_hint = result.get("found")
        if not ids:
            capture(
                "job_search",
                properties={
                    "q": bool(query),
                    "filters": sorted(active_filters.keys()),
                    "result_count": 0,
                    "zero_results": True,
                    "backend": search_backend,
                },
            )
            return JobsListResponse(
                data=[],
                meta={
                    "count": 0,
                    "total": 0,
                    "limit": limit,
                    "offset": offset,
                    "q": query or None,
                    "search_backend": search_backend,
                    "filters": active_filters,
                    "supported_filters": SUPPORTED_FILTERS,
                    "sort": sort,
                },
            )
        uuid_ids: list[UUID] = []
        for raw in ids:
            try:
                uuid_ids.append(UUID(raw))
            except ValueError:
                continue
        found = session.scalars(select(Job).where(Job.id.in_(uuid_ids), Job.is_active.is_(True))).all()
        by_id = {row.id: row for row in found}
        rows = [by_id[i] for i in uuid_ids if i in by_id]
        # Post-filter free-text city/company when Typesense returned a broader text match
        post_filtered = False
        if city and city.strip():
            needle = city.strip().lower()
            rows = [
                r
                for r in rows
                if (r.city and needle in r.city.lower())
                or (r.location and needle in r.location.lower())
            ]
            post_filtered = True
        if company and company.strip():
            needle = company.strip().lower()
            rows = [r for r in rows if needle in (r.company_name or "").lower()]
            post_filtered = True
        if post_filtered:
            # Typesense `found` no longer matches hydrated rows
            total_hint = len(rows)
    else:
        like = f"%{query}%" if query else None
        # Hide employer drafts/pending; sourced ingest remains available when active
        stmt = select(Job).where(
            Job.is_active.is_(True),
            or_(
                Job.ownership == "sourced",
                and_(Job.ownership == "employer", Job.posting_status == "published"),
                Job.ownership.is_(None),  # legacy rows before ownership column
            ),
        )
        if like:
            stmt = stmt.where(
                or_(
                    Job.title.ilike(like),
                    Job.company_name.ilike(like),
                    Job.location.ilike(like),
                    Job.description_text.ilike(like),
                    Job.normalized_title.ilike(like),
                )
            )
        stmt = _apply_job_filters(
            stmt,
            country_code=country_code,
            workplace_type=workplace_type,
            employment_type=employment_type,
            seniority=seniority,
            salary_min=salary_min,
            salary_max=salary_max,
            salary_currency=salary_currency,
            city=city,
            company=company,
            industry=industry,
            posted_after=posted_after,
            skills=None,  # JSON contains varies by dialect; Typesense path preferred
        )
        if sort == "salary_desc":
            stmt = stmt.order_by(Job.salary_max.desc().nulls_last(), *_RECENT)
        else:
            stmt = stmt.order_by(*_RECENT)
        # Fetch a window then paginate in Python when excluding swipes
        fetch_n = offset + limit + len(exclude_ids)
        rows = list(session.scalars(stmt.limit(min(fetch_n, 500))).all())

    if exclude_ids:
        rows = [r for r in rows if r.id not in exclude_ids]

    # Paginate after exclusion
    page = rows[offset : offset + limit] if result is None or exclude_ids else rows[:limit]

    data = [_to_list_item(row, candidate) for row in page]
    if candidate is not None and sort == "fit":
        data.sort(key=lambda j: j.fit_score or 0, reverse=True)
    elif candidate is not None and sort == "relevance" and not query:
        # Prefer fit when browsing without query
        data.sort(key=lambda j: ((j.fit_score or 0), j.fetched_at or datetime.min), reverse=True)

    capture(
        "job_search",
        properties={
            "q": bool(query),
            "filters": sorted(active_filters.keys()),
            "result_count": len(data),
            "zero_results": len(data) == 0,
            "backend": search_backend,
            "exclude_swiped": exclude_swiped,
            "sort": sort,
        },
    )
    capture(
        "job_impressions",
        properties={"count": len(data), "backend": search_backend},
    )

    return JobsListResponse(
        data=data,
        meta={
            "count": len(data),
            "total": total_hint if total_hint is not None else len(data),
            "limit": limit,
            "offset": offset,
            "q": query or None,
            "search_backend": search_backend,
            "filters": active_filters,
            "supported_filters": SUPPORTED_FILTERS,
            "sort": sort,
        },
    )


class JobClosedOut(BaseModel):
    detail: str
    similar: list[JobOut]


class JobReportIn(BaseModel):
    reason: str = Field(description="scam | spam | misleading | other")
    detail: str = ""


class JobReportOut(BaseModel):
    id: UUID
    job_id: UUID
    reason: str


@router.get("/jobs/{job_id}", response_model=JobDetailResponse)
def get_job(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate | None = Depends(get_optional_candidate),
) -> JobDetailResponse:
    row = session.get(Job, job_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    if not row.is_active:
        similar_rows = session.scalars(
            select(Job)
            .where(Job.is_active.is_(True), Job.id != job_id)
            .order_by(Job.fetched_at.desc())
            .limit(5)
        ).all()
        raise HTTPException(
            status_code=410,
            detail={
                "code": "job_closed",
                "message": "This job is no longer open",
                "similar": [_to_list_item(j, candidate).model_dump(mode="json") for j in similar_rows],
            },
        )
    capture("job_click", properties={"job_id": str(job_id), "source": row.source})
    if candidate is not None:
        from app.modules.marketplace.events import emit_marketplace_event

        emit_marketplace_event(
            session,
            event_name="job_viewed",
            actor_type="candidate",
            actor_id=candidate.id,
            candidate_id=candidate.id,
            job_id=job_id,
            idempotency_key=f"job_viewed:{candidate.id}:{job_id}",
            properties={"source": row.source, "ownership": row.ownership},
        )
        session.commit()
    return JobDetailResponse(data=_to_detail(row, candidate))


@router.get("/jobs/{job_id}/related", response_model=JobsListResponse)
def related_jobs(
    job_id: UUID,
    session: Session = Depends(get_session),
    candidate: Candidate | None = Depends(get_optional_candidate),
    limit: int = Query(default=5, ge=1, le=20),
) -> JobsListResponse:
    row = session.get(Job, job_id)
    if row is None or not row.is_active:
        raise HTTPException(status_code=404, detail="Job not found")
    from app.modules.autonomous_apply.policy import _country_reason, _work_countries

    # Suggestions must be roles this candidate can actually take: drop country-limited jobs that exclude
    # them, and when this job itself excludes them, look in their countries instead of its country.
    mine = _work_countries(candidate) if candidate is not None else set()
    excluded_here = bool(mine) and _country_reason(candidate, row) == "country_not_eligible"
    stmt = (
        select(Job)
        .where(Job.is_active.is_(True), Job.id != job_id)
        .order_by(Job.fetched_at.desc())
        .limit(limit * (6 if mine else 3))
    )
    if excluded_here:
        stmt = stmt.where(or_(Job.country_code.in_(mine), Job.workplace_type == "remote"))
    elif row.country_code:
        stmt = stmt.where(
            or_(Job.country_code == row.country_code, Job.workplace_type == "remote")
        )
    candidates = list(session.scalars(stmt).all())
    if mine:
        candidates = [j for j in candidates if _country_reason(candidate, j) != "country_not_eligible"]
    # Prefer same company or overlapping skills
    job_skills = set(row.skills or []) if isinstance(row.skills, list) else set()

    def rank(j: Job) -> tuple[int, int]:
        skill_overlap = 0
        if job_skills and isinstance(j.skills, list):
            skill_overlap = len(job_skills & set(j.skills))
        same_co = 1 if j.company_name.lower() == row.company_name.lower() else 0
        return (skill_overlap + same_co * 2, skill_overlap)

    candidates.sort(key=rank, reverse=True)
    data = [_to_list_item(j, candidate) for j in candidates[:limit]]
    return JobsListResponse(
        data=data,
        meta={"count": len(data), "related_to": str(job_id), "supported_filters": SUPPORTED_FILTERS},
    )


@router.post("/jobs/{job_id}/report", response_model=JobReportOut)
def report_job(
    job_id: UUID,
    body: JobReportIn,
    session: Session = Depends(get_session),
    reporter: str = Depends(owner_key_from_headers),
) -> JobReportOut:
    reason = body.reason.strip().lower()
    if reason not in {"scam", "spam", "misleading", "other"}:
        raise HTTPException(status_code=422, detail="Invalid reason")
    job = session.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    row = JobReport(
        id=uuid4(),
        job_id=job_id,
        reporter_key=reporter,
        reason=reason,
        detail=(body.detail or "").strip()[:2000],
    )
    session.add(row)
    enqueue_outbox(
        session,
        event_type="job.reported",
        aggregate_type="job",
        aggregate_id=str(job_id),
        payload={"job_id": str(job_id), "reason": reason},
    )
    session.commit()
    capture("job_reported", properties={"job_id": str(job_id), "reason": reason})
    return JobReportOut(id=row.id, job_id=job_id, reason=reason)
