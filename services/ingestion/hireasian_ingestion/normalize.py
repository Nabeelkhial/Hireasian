from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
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


def strip_html(value: str | None) -> str | None:
    if not value:
        return None
    text = _TAG_RE.sub(" ", value)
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
        description_text=description_text,
        is_active=True,
        content_hash=digest,
        raw=raw,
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
