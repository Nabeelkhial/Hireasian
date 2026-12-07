"""Personio adapter: the documented public XML feed at https://<slug>.jobs.personio.(de|com)/xml.

Feed shape and job URLs follow career-ops `providers/personio.mjs` (MIT, (c) 2026 Santiago
Fernández de Valderrama). Board id is `slug` (.de host) or `slug@com` (.com host), as the
registry import writes it.

ponytail: XML feed only. career-ops also reads the careers page's undocumented Next.js payload
(per-language versions, and tenants with the feed turned off); add that only if many boards
return 404 here.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET  # stdlib expat (Python 3.12) blocks entity-expansion bombs

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import DEFAULT_HEADERS, DEFAULT_TIMEOUT
from hireasian_ingestion.normalize import NormalizedJob, content_hash_for, strip_html

_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}$")


def feed_host(board_identifier: str) -> str:
    slug, _, region = board_identifier.strip().lower().partition("@")
    if not _SLUG_RE.match(slug) or region not in ("", "de", "com"):
        raise ValueError(f"personio: bad board id {board_identifier!r}")
    return f"{slug}.jobs.personio.{region or 'de'}"


def _text(el: ET.Element, tag: str) -> str:
    found = el.find(tag)
    return (found.text or "").strip() if found is not None and found.text else ""


def parse_personio_xml(xml_text: str, *, host: str, board: BoardRef) -> list[NormalizedJob]:
    root = ET.fromstring(xml_text)
    jobs: list[NormalizedJob] = []
    for pos in root.iter("position"):
        job_id, title = _text(pos, "id"), _text(pos, "name")
        if not job_id.isdigit() or not title:
            continue
        offices = [_text(pos, "office")] + [(o.text or "").strip() for o in pos.findall("additionalOffices/office")]
        location = ", ".join(dict.fromkeys(o for o in offices if o)) or None
        description = strip_html(" ".join(
            f"{_text(d, 'name')} {_text(d, 'value')}" for d in pos.findall("jobDescriptions/jobDescription")
        ))
        url = f"https://{host}/job/{job_id}"
        jobs.append(NormalizedJob(
            source="personio",
            external_id=f"{host}:{job_id}",
            title=title,
            company_name=board.company_name,
            location=location,
            apply_url=url,
            source_url=url,
            description_text=description,
            is_active=True,
            content_hash=content_hash_for(
                title=title, company_name=board.company_name, location=location,
                apply_url=url, description_text=description,
            ),
            raw={
                "id": job_id, "office": location, "createdAt": _text(pos, "createdAt"),
                "employmentType": _text(pos, "employmentType"), "schedule": _text(pos, "schedule"),
                "seniority": _text(pos, "seniority"), "_board": board.board_identifier,
            },
        ))
    return jobs


class PersonioAdapter:
    provider = "personio"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        host = feed_host(board.board_identifier)
        http = self._client or httpx.Client(timeout=DEFAULT_TIMEOUT, headers=DEFAULT_HEADERS, follow_redirects=False)
        try:
            resp = http.get(f"https://{host}/xml")
            resp.raise_for_status()
            return parse_personio_xml(resp.text, host=host, board=board)
        finally:
            if self._client is None:
                http.close()
