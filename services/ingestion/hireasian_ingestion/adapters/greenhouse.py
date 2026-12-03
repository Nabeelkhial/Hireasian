from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.greenhouse import fetch_greenhouse_board
from hireasian_ingestion.normalize import NormalizedJob, parse_greenhouse_board


class GreenhouseAdapter:
    provider = "greenhouse"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        payload = fetch_greenhouse_board(board.board_identifier, client=self._client)
        return parse_greenhouse_board(
            payload,
            board_token=board.board_identifier,
            company_name=board.company_name,
        )
