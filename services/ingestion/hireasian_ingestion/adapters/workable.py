"""Workable adapter: public widget API https://apply.workable.com/api/v1/widget/accounts/<slug>.

One GET returns every published job with its description (`details=true`). No auth, no paging.
"""

from __future__ import annotations

import re

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import get_json
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for, strip_html

WIDGET_URL = "https://apply.workable.com/api/v1/widget/accounts/{slug}"
_SLUG_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$")


def _location(job: dict) -> str | None:
    places = []
    for loc in job.get("locations") or [{"city": job.get("city"), "region": job.get("state"), "country": job.get("country")}]:
        if isinstance(loc, dict):
            place = ", ".join(p for p in (loc.get("city"), loc.get("region"), loc.get("country")) if p)
            if place:
                places.append(place)
    if str(job.get("telecommuting")).lower() == "true":
        places.append("Remote")
    return "; ".join(dict.fromkeys(places)) or None


def parse_workable(payload: dict, *, board: BoardRef) -> list[NormalizedJob]:
    jobs: list[NormalizedJob] = []
    for job in payload.get("jobs") or []:
        if not isinstance(job, dict):
            continue
        code, title = str(job.get("shortcode") or "").strip(), str(job.get("title") or "").strip()
        if not code or not title:
            continue
        url = job.get("url") or f"https://apply.workable.com/j/{code}"
        location = _location(job)
        description = strip_html(job.get("description"))
        jobs.append(NormalizedJob(
            source="workable",
            external_id=code,
            title=title,
            company_name=board.company_name,
            location=location,
            apply_url=job.get("application_url") or url,
            source_url=url,
            description_text=description,
            is_active=True,
            content_hash=content_hash_for(
                title=title, company_name=board.company_name, location=location,
                apply_url=url, description_text=description,
            ),
            raw={k: job.get(k) for k in (
                "shortcode", "employment_type", "telecommuting", "department", "published_on",
                "experience", "industry", "locations",
            )} | {"_board": board.board_identifier},
        ))
    return jobs


class WorkableAdapter:
    provider = "workable"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        slug = board.board_identifier.strip()
        if not _SLUG_RE.match(slug):
            raise ValueError(f"workable: bad board id {slug!r}")
        payload = get_json(WIDGET_URL.format(slug=slug), params={"details": "true"}, client=self._client)
        if not isinstance(payload, dict):
            raise ValueError(f"Unexpected Workable payload type: {type(payload)}")
        return parse_workable(payload, board=board)
