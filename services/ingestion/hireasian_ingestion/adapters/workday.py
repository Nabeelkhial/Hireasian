"""Workday adapter: the public CXS jobs endpoint (POST, paginated, no auth).

Ported from career-ops `providers/workday.mjs` (MIT, (c) 2026 Santiago Fernández de Valderrama):
endpoint shapes, page size, the 2000-offset ceiling, 429 back-off and the per-page delay.

ponytail: list endpoint only. Descriptions need one detail request per job, and boards that
clamp at offset 2000 aren't split by facet the way career-ops does. Add both when matching
quality or very large tenants (10k+ postings) need them.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import DEFAULT_HEADERS, DEFAULT_TIMEOUT
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for

PAGE_SIZE = 20
OFFSET_CEILING = 2000  # CXS repeats page 0 past this on some tenants
INTER_PAGE_DELAY_S = 0.25
MAX_429_RETRIES = 6
MAX_5XX_RETRIES = 3

_JOBS_RE = re.compile(r"^https://([\w-]+)\.(wd[\w-]*)\.myworkdayjobs\.com/(?:[a-z]{2}-[A-Z]{2}/)?([^/?#]+)")
_SITE_RE = re.compile(r"^https://([\w-]+)\.myworkdaysite\.com/recruiting/([\w-]+)/([^/?#]+)")
_ID_RE = re.compile(r"^([\w-]+)/(wd[\w-]*)/([\w.-]+)$")


@dataclass(frozen=True)
class Endpoint:
    origin: str
    api: str
    job_base: str


def resolve_endpoint(board: BoardRef) -> Endpoint:
    """Workday host from careers_page when it is a Workday URL, else from `tenant/wdN/site`."""
    url = (board.careers_page or "").strip()
    if m := _SITE_RE.match(url):
        instance, tenant, site = m.groups()
        origin = f"https://{instance}.myworkdaysite.com"
        return Endpoint(origin, f"{origin}/wday/cxs/{tenant}/{site}/jobs", f"{origin}/recruiting/{tenant}/{site}")
    if m := _JOBS_RE.match(url):
        tenant, instance, site = m.groups()
    elif m := _ID_RE.match(board.board_identifier.strip()):
        tenant, instance, site = m.groups()
    else:
        raise ValueError(f"workday: cannot derive CXS endpoint for {board.board_identifier!r}")
    origin = f"https://{tenant}.{instance}.myworkdayjobs.com"
    return Endpoint(origin, f"{origin}/wday/cxs/{tenant}/{site}/jobs", f"{origin}/{site}")


def _location_from_path(path: str) -> str | None:
    m = re.match(r"/job/([^/]+)/", path)
    return m.group(1).replace("-", " ") if m else None


def _post(http: httpx.Client, ep: Endpoint, offset: int, *, sleep=time.sleep) -> dict:
    body = {"limit": PAGE_SIZE, "offset": offset, "searchText": "", "appliedFacets": {}}
    # ponytail: honest UA (design §4); tenants whose bot wall rejects it fail and go to hand-off.
    headers = {
        "accept": "application/json",
        "accept-language": "en-US,en;q=0.9",
        "origin": ep.origin,
        "referer": f"{ep.job_base}/",
    }
    tries_429 = tries_5xx = 0
    while True:
        try:
            resp = http.post(ep.api, json=body, headers=headers)
        except httpx.TransportError:
            if tries_5xx >= MAX_5XX_RETRIES:
                raise
            tries_5xx += 1
            sleep(0.5 * 2**tries_5xx)
            continue
        if resp.status_code == 429 and tries_429 < MAX_429_RETRIES:
            tries_429 += 1
            retry_after = resp.headers.get("retry-after", "")
            wait = float(retry_after) if retry_after.isdigit() else min(2.0 * 2 ** (tries_429 - 1), 30.0)
            sleep(min(wait, 60.0))
            continue
        if resp.status_code >= 500 and tries_5xx < MAX_5XX_RETRIES:
            tries_5xx += 1
            sleep(0.5 * 2**tries_5xx)
            continue
        resp.raise_for_status()
        data = resp.json()
        if not isinstance(data, dict):
            raise ValueError(f"Unexpected Workday payload type: {type(data)}")
        return data


class WorkdayAdapter:
    provider = "workday"

    def __init__(self, client: httpx.Client | None = None, *, sleep=time.sleep) -> None:
        self._client = client
        self._sleep = sleep

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        ep = resolve_endpoint(board)
        http = self._client or httpx.Client(timeout=DEFAULT_TIMEOUT, headers=DEFAULT_HEADERS, follow_redirects=False)
        jobs: dict[str, NormalizedJob] = {}
        try:
            total: int | None = None
            offset = 0
            while offset < OFFSET_CEILING:
                if offset:
                    self._sleep(INTER_PAGE_DELAY_S)
                page = _post(http, ep, offset, sleep=self._sleep)
                if total is None and isinstance(page.get("total"), int):
                    total = page["total"]
                postings = page.get("jobPostings") or []
                for p in postings:
                    if not isinstance(p, dict):
                        continue
                    path, title = p.get("externalPath"), (p.get("title") or "").strip()
                    if not isinstance(path, str) or not path.startswith("/") or not title or path in jobs:
                        continue
                    url = ep.job_base + path
                    location = p.get("locationsText") or _location_from_path(path)
                    jobs[path] = NormalizedJob(
                        source="workday",
                        external_id=path,
                        title=title,
                        company_name=board.company_name,
                        location=location,
                        apply_url=url,
                        source_url=url,
                        description_text=None,
                        is_active=True,
                        content_hash=content_hash_for(
                            title=title, company_name=board.company_name, location=location,
                            apply_url=url, description_text=None,
                        ),
                        raw={**p, "_board": board.board_identifier},
                    )
                offset += PAGE_SIZE
                if len(postings) < PAGE_SIZE or (total is not None and offset >= total):
                    break
        finally:
            if self._client is None:
                http.close()
        return list(jobs.values())
