"""Typesense job index — soft-fails to Postgres when Typesense is down."""

from __future__ import annotations

import logging
import os
from datetime import datetime
from typing import Any
from uuid import UUID

logger = logging.getLogger(__name__)

COLLECTION = os.getenv("TYPESENSE_JOBS_COLLECTION", "jobs_v3")
_client: Any | None = None
_ensured = False
_down_until: float = 0.0

_SCHEMA_FIELDS = [
    {"name": "title", "type": "string"},
    {"name": "normalized_title", "type": "string", "optional": True},
    {"name": "company_name", "type": "string", "facet": True},
    {"name": "location", "type": "string", "optional": True, "facet": True},
    {"name": "city", "type": "string", "optional": True, "facet": True},
    {"name": "country_code", "type": "string", "optional": True, "facet": True},
    {"name": "source", "type": "string", "facet": True},
    {"name": "apply_url", "type": "string"},
    {"name": "description_text", "type": "string", "optional": True},
    {"name": "skills", "type": "string[]", "optional": True, "facet": True},
    {"name": "employment_type", "type": "string", "optional": True, "facet": True},
    {"name": "seniority", "type": "string", "optional": True, "facet": True},
    {"name": "workplace_type", "type": "string", "optional": True, "facet": True},
    {"name": "remote_scope", "type": "string", "optional": True, "facet": True},
    {"name": "industry", "type": "string", "optional": True, "facet": True},
    {"name": "salary_min", "type": "float", "optional": True},
    {"name": "salary_max", "type": "float", "optional": True},
    {"name": "salary_currency", "type": "string", "optional": True, "facet": True},
    {"name": "location_confidence", "type": "int32", "optional": True},
    {"name": "is_active", "type": "bool", "facet": True},
    {"name": "status", "type": "string", "optional": True, "facet": True},
    {"name": "fetched_at", "type": "int64"},
]


def typesense_enabled() -> bool:
    return os.getenv("TYPESENSE_ENABLED", "1").lower() not in {"0", "false", "no"}


def _config() -> dict[str, Any]:
    return {
        "api_key": os.getenv("TYPESENSE_API_KEY", "hireasian-dev-key"),
        "nodes": [
            {
                "host": os.getenv("TYPESENSE_HOST", "localhost"),
                "port": os.getenv("TYPESENSE_PORT", "8108"),
                "protocol": os.getenv("TYPESENSE_PROTOCOL", "http"),
            }
        ],
        "connection_timeout_seconds": float(os.getenv("TYPESENSE_TIMEOUT", "1")),
    }


def get_client() -> Any | None:
    global _client, _down_until
    if not typesense_enabled():
        return None
    import time

    if _client is not None:
        return _client
    if time.time() < _down_until:
        return None
    try:
        import typesense  # type: ignore
    except ImportError:
        logger.warning("typesense package missing — search falls back to Postgres")
        _down_until = time.time() + 60
        return None
    try:
        client = typesense.Client(_config())
        client.collections.retrieve()
        _client = client
        return _client
    except Exception as exc:  # noqa: BLE001
        logger.info("typesense unavailable (%s) — Postgres fallback", exc)
        _client = None
        _down_until = time.time() + 30
        return None


def ensure_collection(client: Any | None = None) -> bool:
    global _ensured
    client = client or get_client()
    if client is None:
        return False
    if _ensured:
        return True
    try:
        names = {c["name"] for c in client.collections.retrieve()}
        if COLLECTION not in names:
            client.collections.create(
                {
                    "name": COLLECTION,
                    "fields": _SCHEMA_FIELDS,
                    "default_sorting_field": "fetched_at",
                }
            )
        _ensured = True
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("typesense ensure_collection failed: %s", exc)
        return False


def job_to_doc(job: Any) -> dict[str, Any]:
    # ponytail: "fetched_at" in the index means "posted" (sort key for recent); renaming the
    # field needs a collection migration. Falls back to fetch time.
    fetched = (
        getattr(job, "published_at", None)
        or getattr(job, "fetched_at", None)
    )
    fetched_ts = int(fetched.timestamp()) if fetched is not None else 0
    skills = getattr(job, "skills", None) or []
    if not isinstance(skills, list):
        skills = []
    doc: dict[str, Any] = {
        "id": str(job.id),
        "title": job.title or "",
        "normalized_title": getattr(job, "normalized_title", None) or "",
        "company_name": job.company_name or "",
        "location": job.location or "",
        "city": getattr(job, "city", None) or "",
        "country_code": getattr(job, "country_code", None) or "",
        "source": job.source or "",
        "apply_url": job.apply_url or "",
        "description_text": (job.description_text or "")[:8000],
        "skills": [str(s) for s in skills][:50],
        "employment_type": getattr(job, "employment_type", None) or "",
        "seniority": getattr(job, "seniority", None) or "",
        "workplace_type": getattr(job, "workplace_type", None) or "",
        "remote_scope": getattr(job, "remote_scope", None) or "",
        "industry": getattr(job, "company_industry", None) or "",
        "is_active": bool(job.is_active),
        "status": getattr(job, "status", None) or ("active" if job.is_active else "expired"),
        "fetched_at": fetched_ts,
    }
    conf = getattr(job, "location_confidence", None)
    if conf is not None:
        doc["location_confidence"] = int(conf)
    salary_min = getattr(job, "salary_min", None)
    salary_max = getattr(job, "salary_max", None)
    if salary_min is not None:
        doc["salary_min"] = float(salary_min)
    if salary_max is not None:
        doc["salary_max"] = float(salary_max)
    currency = getattr(job, "salary_currency", None)
    if currency:
        doc["salary_currency"] = currency
    return doc


def upsert_job(job: Any) -> bool:
    client = get_client()
    if not ensure_collection(client):
        return False
    assert client is not None
    try:
        client.collections[COLLECTION].documents.upsert(job_to_doc(job))
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("typesense upsert failed id=%s: %s", getattr(job, "id", None), exc)
        return False


def remove_job(job_id: UUID | str) -> bool:
    client = get_client()
    if not ensure_collection(client):
        return False
    assert client is not None
    try:
        client.collections[COLLECTION].documents[str(job_id)].delete()
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("typesense delete failed id=%s: %s", job_id, exc)
        return False


def reindex_jobs(jobs: list[Any]) -> int:
    client = get_client()
    if not ensure_collection(client):
        return 0
    assert client is not None
    docs = [job_to_doc(j) for j in jobs]
    if not docs:
        return 0
    try:
        client.collections[COLLECTION].documents.import_(docs, {"action": "upsert"})
        return len(docs)
    except Exception as exc:  # noqa: BLE001
        logger.warning("typesense reindex failed: %s", exc)
        n = 0
        for j in jobs:
            if upsert_job(j):
                n += 1
        return n


def search_jobs(
    *,
    q: str = "*",
    limit: int = 50,
    offset: int = 0,
    active_only: bool = True,
    country_code: str | None = None,
    workplace_type: str | None = None,
    employment_type: str | None = None,
    seniority: str | None = None,
    salary_min: float | None = None,
    salary_max: float | None = None,
    salary_currency: str | None = None,
    city: str | None = None,
    company: str | None = None,
    industry: str | None = None,
    skills: list[str] | None = None,
    posted_after: datetime | None = None,
    sort_by: str = "fetched_at:desc",
) -> dict[str, Any] | None:
    """Search Typesense. Returns {ids, found} or None if unavailable."""
    client = get_client()
    if not ensure_collection(client):
        return None
    assert client is not None
    query = (q or "").strip() or "*"
    filters: list[str] = []
    if active_only:
        filters.append("is_active:true")
    if country_code:
        filters.append(f"country_code:={country_code.upper()}")
    if workplace_type:
        filters.append(f"workplace_type:={workplace_type}")
    if employment_type:
        filters.append(f"employment_type:={employment_type}")
    if seniority:
        filters.append(f"seniority:={seniority}")
    if salary_min is not None:
        filters.append(f"salary_max:>={float(salary_min)}")
    if salary_max is not None:
        filters.append(f"salary_min:<={float(salary_max)}")
    if salary_currency:
        filters.append(f"salary_currency:={salary_currency.upper()}")
    if city:
        filters.append(f"city:={city}")
    if company:
        # Typesense exact facet filter — free-text company also in q
        filters.append(f"company_name:={company}")
    if industry:
        filters.append(f"industry:={industry}")
    if posted_after is not None:
        filters.append(f"fetched_at:>={int(posted_after.timestamp())}")
    if skills:
        skill_filters = " || ".join(f"skills:={s}" for s in skills[:10])
        if skill_filters:
            filters.append(f"({skill_filters})")

    per_page = min(max(limit, 1), 100)
    page = max(1, (offset // per_page) + 1)
    params: dict[str, Any] = {
        "q": query,
        "query_by": "title,normalized_title,company_name,location,city,description_text,skills,industry",
        "per_page": per_page,
        "page": page,
        "sort_by": sort_by,
    }
    if filters:
        params["filter_by"] = " && ".join(filters)
    try:
        res = client.collections[COLLECTION].documents.search(params)
        ids = [hit["document"]["id"] for hit in res.get("hits") or []]
        return {"ids": ids, "found": int(res.get("found") or len(ids))}
    except Exception as exc:  # noqa: BLE001
        logger.warning("typesense search failed: %s", exc)
        return None


def search_job_ids(
    *,
    q: str = "*",
    limit: int = 50,
    active_only: bool = True,
    country_code: str | None = None,
    workplace_type: str | None = None,
    employment_type: str | None = None,
    seniority: str | None = None,
    salary_min: float | None = None,
    skills: list[str] | None = None,
    **kwargs: Any,
) -> list[str] | None:
    """Backward-compatible wrapper."""
    result = search_jobs(
        q=q,
        limit=limit,
        active_only=active_only,
        country_code=country_code,
        workplace_type=workplace_type,
        employment_type=employment_type,
        seniority=seniority,
        salary_min=salary_min,
        skills=skills,
        **{k: v for k, v in kwargs.items() if k in {
            "salary_max", "salary_currency", "city", "company", "industry", "posted_after", "sort_by", "offset"
        }},
    )
    if result is None:
        return None
    return result["ids"]
