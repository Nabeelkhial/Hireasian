"""Small public job feeds: Recruitee, Breezy, Pinpoint, Rippling (JSON), Teamtailor (RSS), JazzHR (XML).

Each provider publishes a documented, unauthenticated feed meant for embedding a company's jobs
on its own site. One fetch per board; each parser maps a few fields to NormalizedJob.

ponytail: one module, one table of providers. Give a provider its own file only when it needs
pagination, auth or per-job detail calls.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET  # stdlib expat (Python 3.12) blocks entity-expansion bombs
from typing import Any, Callable

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import DEFAULT_HEADERS, DEFAULT_TIMEOUT
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for, strip_html

_SLUG_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_TT = "{https://teamtailor.com/locations}"


def _job(provider: str, board: BoardRef, ext_id: Any, title: Any, url: Any, location: Any,
         description: Any, raw: dict[str, Any]) -> NormalizedJob | None:
    title, url = str(title or "").strip(), str(url or "").strip()
    if not ext_id or not title or not url.startswith("https://"):
        return None
    location = ", ".join(dict.fromkeys(p for p in (location or []) if p)) or None
    text = strip_html(str(description or "")) if description else None
    return NormalizedJob(
        source=provider,
        external_id=f"{board.board_identifier}:{ext_id}",
        title=title[:512],
        company_name=board.company_name,
        location=location,
        apply_url=url,
        source_url=url,
        description_text=text,
        is_active=True,
        content_hash=content_hash_for(title=title, company_name=board.company_name, location=location,
                                      apply_url=url, description_text=text),
        raw={**raw, "_board": board.board_identifier},
    )


def _recruitee(data: Any, board: BoardRef) -> list[NormalizedJob | None]:
    return [
        _job("recruitee", board, o.get("id"), o.get("title"), o.get("careers_url"),
             [o.get("location")] if o.get("location") else [o.get("city"), o.get("country")],
             o.get("description"),
             {"remote": o.get("remote"), "employment_type": o.get("employment_type_code"),
              "published_at": o.get("published_at"), "salary": o.get("salary")})
        for o in (data or {}).get("offers", [])
    ]


def _breezy(data: Any, board: BoardRef) -> list[NormalizedJob | None]:
    out = []
    for j in data or []:
        loc = j.get("location") or {}
        place = [loc.get("name") or (loc.get("city"))] if isinstance(loc, dict) else []
        if isinstance(loc, dict) and loc.get("is_remote"):
            place.append("Remote")
        out.append(_job("breezy", board, j.get("id"), j.get("name"), j.get("url"), place, j.get("description"),
                        {"published_at": j.get("published_date"), "salary_text": j.get("salary"),
                         "employment_type": (j.get("type") or {}).get("name")}))
    return out


def _pinpoint(data: Any, board: BoardRef) -> list[NormalizedJob | None]:
    out = []
    for p in (data or {}).get("data", []):
        loc = p.get("location") or {}
        desc = " ".join(str(p.get(k) or "") for k in ("description", "key_responsibilities", "skills_knowledge_expertise"))
        out.append(_job("pinpoint", board, p.get("id"), p.get("title"), p.get("url"),
                        [loc.get("name"), "Remote" if p.get("workplace_type") == "remote" else None], desc,
                        {"workplace_type": p.get("workplace_type"), "employment_type": p.get("employment_type"),
                         "compensation": p.get("compensation"), "deadline_at": p.get("deadline_at")}))
    return out


def _rippling(data: Any, board: BoardRef) -> list[NormalizedJob | None]:
    return [
        _job("rippling", board, j.get("uuid"), j.get("name"), j.get("url"),
             [(j.get("workLocation") or {}).get("label")], None,
             {"department": (j.get("department") or {}).get("label")})
        for j in data or []
    ]


def _teamtailor(xml_text: str, board: BoardRef) -> list[NormalizedJob | None]:
    out = []
    for it in ET.fromstring(xml_text).iter("item"):
        locs = [", ".join(p for p in ((l.findtext(f"{_TT}city") or "").strip(), (l.findtext(f"{_TT}country") or "").strip()) if p)
                for l in it.iter(f"{_TT}location")]
        if (it.findtext("remoteStatus") or "none").strip() not in ("none", ""):
            locs.append("Remote")
        out.append(_job("teamtailor", board, it.findtext("guid"), it.findtext("title"), it.findtext("link"), locs,
                        it.findtext("description"),
                        {"published_at": it.findtext("pubDate"), "remote_status": it.findtext("remoteStatus")}))
    return out


def _jazzhr(xml_text: str, board: BoardRef) -> list[NormalizedJob | None]:
    out = []
    for j in ET.fromstring(xml_text).iter("job"):
        if (j.findtext("status") or "").strip().lower() not in ("open", ""):
            continue
        place = ", ".join(p for p in ((j.findtext(t) or "").strip() for t in ("city", "state", "country")) if p)
        out.append(_job("jazzhr", board, (j.findtext("id") or "").strip(), j.findtext("title"), j.findtext("url"),
                        [place], j.findtext("description"),
                        {"type": j.findtext("type"), "department": j.findtext("department")}))
    return out


# provider -> (feed URL for a board slug, "json" | "xml", parser)
FEEDS: dict[str, tuple[str, str, Callable[[Any, BoardRef], list[NormalizedJob | None]]]] = {
    "recruitee": ("https://{slug}.recruitee.com/api/offers/", "json", _recruitee),
    "breezy": ("https://{slug}.breezy.hr/json", "json", _breezy),
    "pinpoint": ("https://{slug}.pinpointhq.com/postings.json", "json", _pinpoint),
    "rippling": ("https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs", "json", _rippling),
    "teamtailor": ("https://{slug}.teamtailor.com/jobs.rss", "xml", _teamtailor),
    "jazzhr": ("https://app.jazz.co/feeds/export/jobs/{slug}", "xml", _jazzhr),
}


class FeedAdapter:
    def __init__(self, provider: str, client: httpx.Client | None = None) -> None:
        self.provider = provider
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        slug = board.board_identifier.strip()
        if not _SLUG_RE.match(slug) or ".." in slug:
            raise ValueError(f"{self.provider}: bad board id {slug!r}")
        url, kind, parse = FEEDS[self.provider]
        http = self._client or httpx.Client(timeout=DEFAULT_TIMEOUT, headers=DEFAULT_HEADERS, follow_redirects=True)
        try:
            resp = http.get(url.format(slug=slug))
            resp.raise_for_status()
            jobs = parse(resp.json() if kind == "json" else resp.text, board)
        finally:
            if self._client is None:
                http.close()
        return [j for j in jobs if j is not None]
