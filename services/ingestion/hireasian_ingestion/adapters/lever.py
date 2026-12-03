from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import get_json
from hireasian_ingestion.normalize import NormalizedJob, parse_lever_board

LEVER_URL = "https://api.lever.co/v0/postings/{slug}"


class LeverAdapter:
    provider = "lever"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        url = LEVER_URL.format(slug=board.board_identifier)
        payload = get_json(url, params={"mode": "json"}, client=self._client)
        if not isinstance(payload, list):
            raise ValueError(f"Unexpected Lever payload type: {type(payload)}")
        return parse_lever_board(
            payload,
            company_slug=board.board_identifier,
            company_name=board.company_name,
        )
