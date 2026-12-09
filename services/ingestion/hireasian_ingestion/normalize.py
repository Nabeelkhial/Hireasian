from __future__ import annotations

import hashlib
import html
import re
import uuid
from dataclasses import dataclass, replace
from typing import Any


_TAG_RE = re.compile(r"<[^>]+>")


@dataclass(frozen=True)
class NormalizedJob:
    source: str
    external_id: str
    title: str
    company_name: str
    location: str | None
    apply_url: str
    description_text: str | None
    is_active: bool
    content_hash: str
    raw: dict[str, Any]
    source_url: str | None = None
    company_board_id: uuid.UUID | None = None


def strip_html(value: str | None) -> str | None:
    if not value:
        return None
    # Greenhouse sends entity-escaped HTML ("&lt;p&gt;"): decode, strip tags, then decode
    # the text's own entities ("&amp;nbsp;" -> "&nbsp;" -> " ").
    text = _TAG_RE.sub(" ", html.unescape(value))
    text = html.unescape(text).replace("\xa0", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text or None


def content_hash_for(
    *,
    title: str,
    company_name: str,
    location: str | None,
    apply_url: str,
    description_text: str | None,
) -> str:
    material = "|".join(
        [
            title.strip().lower(),
            company_name.strip().lower(),
            (location or "").strip().lower(),
            apply_url.strip(),
            (description_text or "").strip(),
        ]
    )
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def with_board(job: NormalizedJob, board_id: uuid.UUID | None) -> NormalizedJob:
    return replace(job, company_board_id=board_id)


def normalize_greenhouse_job(
    raw: dict[str, Any],
    *,
    board_token: str,
    company_name: str,
) -> NormalizedJob | None:
    external = raw.get("id")
    title = raw.get("title")
    apply_url = raw.get("absolute_url")
    if external is None or not title or not apply_url:
        return None

    location_obj = raw.get("location") or {}
    location = location_obj.get("name") if isinstance(location_obj, dict) else None
    description_text = strip_html(raw.get("content"))
    external_id = str(external)
    digest = content_hash_for(
        title=title,
        company_name=company_name,
        location=location,
        apply_url=apply_url,
        description_text=description_text,
    )
    return NormalizedJob(
        source="greenhouse",
        external_id=external_id,
        title=title,
        company_name=company_name,
        location=location,
        apply_url=apply_url,
        source_url=apply_url,
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw={**raw, "_board_token": board_token},
    )


def parse_greenhouse_board(
    payload: dict[str, Any],
    *,
    board_token: str,
    company_name: str,
) -> list[NormalizedJob]:
    jobs_raw = payload.get("jobs") or []
    out: list[NormalizedJob] = []
    for item in jobs_raw:
        if not isinstance(item, dict):
            continue
        normalized = normalize_greenhouse_job(
            item, board_token=board_token, company_name=company_name
        )
        if normalized is not None:
            out.append(normalized)
    return out


def normalize_lever_job(
    raw: dict[str, Any],
    *,
    company_slug: str,
    company_name: str,
) -> NormalizedJob | None:
    external = raw.get("id")
    title = raw.get("text")
    apply_url = raw.get("hostedUrl") or raw.get("applyUrl")
    if external is None or not title or not apply_url:
        return None

    categories = raw.get("categories") or {}
    location = None
    if isinstance(categories, dict):
        location = categories.get("location") or categories.get("allLocations")
        if isinstance(location, list):
            location = ", ".join(str(x) for x in location) or None

    description_text = raw.get("descriptionPlain") or strip_html(raw.get("description"))
    external_id = str(external)
    digest = content_hash_for(
        title=title,
        company_name=company_name,
        location=location,
        apply_url=apply_url,
        description_text=description_text,
    )
    return NormalizedJob(
        source="lever",
        external_id=external_id,
        title=title,
        company_name=company_name,
        location=location if isinstance(location, str) else None,
        apply_url=apply_url,
        source_url=apply_url,
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw={**raw, "_board_slug": company_slug},
    )


def parse_lever_board(
    payload: list[Any] | dict[str, Any],
    *,
    company_slug: str,
    company_name: str,
) -> list[NormalizedJob]:
    jobs_raw = payload if isinstance(payload, list) else payload.get("data") or []
    out: list[NormalizedJob] = []
    for item in jobs_raw:
        if not isinstance(item, dict):
            continue
        normalized = normalize_lever_job(
            item, company_slug=company_slug, company_name=company_name
        )
        if normalized is not None:
            out.append(normalized)
    return out


def normalize_smartrecruiters_job(
    raw: dict[str, Any],
    *,
    company_id: str,
    company_name: str,
) -> NormalizedJob | None:
    external = raw.get("id") or raw.get("uuid")
    title = raw.get("name") or raw.get("title")
    ref = raw.get("ref") or {}
    apply_url = None
    if isinstance(ref, dict):
        apply_url = ref.get("jobAdUrl") or ref.get("jobPostingUrl")
    apply_url = apply_url or raw.get("applyUrl") or raw.get("url")
    if external is None or not title or not apply_url:
        return None

    location_obj = raw.get("location") or {}
    location = None
    if isinstance(location_obj, dict):
        parts = [
            location_obj.get("city"),
            location_obj.get("region"),
            location_obj.get("country"),
        ]
        location = ", ".join(p for p in parts if p) or location_obj.get("fullLocation")

    description_text = strip_html(raw.get("jobAd") if isinstance(raw.get("jobAd"), str) else None)
    external_id = str(external)
    digest = content_hash_for(
        title=title,
        company_name=company_name,
        location=location,
        apply_url=apply_url,
        description_text=description_text,
    )
    return NormalizedJob(
        source="smartrecruiters",
        external_id=external_id,
        title=title,
        company_name=company_name,
        location=location,
        apply_url=apply_url,
        source_url=apply_url,
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw={**raw, "_company_id": company_id},
    )


def parse_smartrecruiters_board(
    payload: dict[str, Any],
    *,
    company_id: str,
    company_name: str,
) -> list[NormalizedJob]:
    jobs_raw = payload.get("content") or payload.get("jobs") or []
    out: list[NormalizedJob] = []
    for item in jobs_raw:
        if not isinstance(item, dict):
            continue
        normalized = normalize_smartrecruiters_job(
            item, company_id=company_id, company_name=company_name
        )
        if normalized is not None:
            out.append(normalized)
    return out


def normalize_remoteok_job(
    raw: dict[str, Any],
    *,
    company_name_fallback: str = "RemoteOK",
) -> NormalizedJob | None:
    # Element 0 of the API is legal metadata, not a job.
    if "legal" in raw and "id" not in raw and "position" not in raw:
        return None
    external = raw.get("id") or raw.get("slug")
    title = raw.get("position") or raw.get("title")
    apply_url = raw.get("url") or raw.get("apply_url")
    if external is None or not title or not apply_url:
        return None
    if isinstance(apply_url, str) and apply_url.startswith("/"):
        apply_url = f"https://remoteok.com{apply_url}"

    company_name = raw.get("company") or company_name_fallback
    location = raw.get("location")
    if isinstance(location, list):
        location = ", ".join(str(x) for x in location) or None
    description_text = strip_html(raw.get("description"))
    tags = raw.get("tags")
    if not description_text and isinstance(tags, list):
        description_text = ", ".join(str(t) for t in tags) or None

    external_id = str(external)
    digest = content_hash_for(
        title=title,
        company_name=company_name,
        location=location if isinstance(location, str) else None,
        apply_url=apply_url,
        description_text=description_text,
    )
    return NormalizedJob(
        source="remoteok",
        external_id=external_id,
        title=title,
        company_name=company_name,
        location=location if isinstance(location, str) else None,
        apply_url=apply_url,
        source_url=apply_url,
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw={**raw, "_attribution": "Remote OK"},
    )


def parse_remoteok_feed(payload: list[Any]) -> list[NormalizedJob]:
    out: list[NormalizedJob] = []
    for item in payload:
        if not isinstance(item, dict):
            continue
        normalized = normalize_remoteok_job(item)
        if normalized is not None:
            out.append(normalized)
    return out


def normalize_ashby_job(
    raw: dict[str, Any],
    *,
    board_slug: str,
    company_name: str,
) -> NormalizedJob | None:
    external = raw.get("id")
    title = raw.get("title")
    apply_url = raw.get("jobUrl") or raw.get("applyUrl")
    if not apply_url and external:
        apply_url = f"https://jobs.ashbyhq.com/{board_slug}/{external}"
    if external is None or not title or not apply_url:
        return None

    location = raw.get("location")
    if isinstance(location, dict):
        location = location.get("name") or location.get("locationName")
    description_text = strip_html(raw.get("descriptionHtml") or raw.get("descriptionPlain"))
    external_id = str(external)
    digest = content_hash_for(
        title=title,
        company_name=company_name,
        location=location if isinstance(location, str) else None,
        apply_url=apply_url,
        description_text=description_text,
    )
    return NormalizedJob(
        source="ashby",
        external_id=external_id,
        title=title,
        company_name=company_name,
        location=location if isinstance(location, str) else None,
        apply_url=apply_url,
        source_url=apply_url,
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw={**raw, "_board_slug": board_slug},
    )


def parse_ashby_board(
    payload: dict[str, Any],
    *,
    board_slug: str,
    company_name: str,
) -> list[NormalizedJob]:
    # Ashby GraphQL shapes vary; accept jobBoard / jobs arrays.
    jobs_raw: list[Any] = []
    data = payload.get("data") if isinstance(payload.get("data"), dict) else payload
    if isinstance(data, dict):
        board = data.get("jobBoard") or data.get("jobBoardWithTeams") or data
        if isinstance(board, dict):
            jobs_raw = board.get("jobPostings") or board.get("jobs") or []
        if not jobs_raw:
            jobs_raw = data.get("jobs") or []
    out: list[NormalizedJob] = []
    for item in jobs_raw:
        if not isinstance(item, dict):
            continue
        normalized = normalize_ashby_job(
            item, board_slug=board_slug, company_name=company_name
        )
        if normalized is not None:
            out.append(normalized)
    return out
