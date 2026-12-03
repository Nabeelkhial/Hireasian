from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import get_json
from hireasian_ingestion.normalize import NormalizedJob, parse_remoteok_feed

REMOTEOK_URL = "https://remoteok.com/api"


class RemoteOkAdapter:
    """Global feed adapter. board_identifier is ignored (single public feed)."""

    provider = "remoteok"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        payload = get_json(REMOTEOK_URL, client=self._client)
        if not isinstance(payload, list):
            raise ValueError(f"Unexpected RemoteOK payload type: {type(payload)}")
        jobs = parse_remoteok_feed(payload)
        # Optional company filter when board_identifier is not the sentinel "feed".
        if board.board_identifier and board.board_identifier.lower() not in {"feed", "*", "all"}:
            needle = board.board_identifier.lower()
            jobs = [j for j in jobs if needle in j.company_name.lower()]
        return jobs
