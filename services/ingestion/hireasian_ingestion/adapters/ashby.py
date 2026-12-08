from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import get_json
from hireasian_ingestion.normalize import NormalizedJob, parse_ashby_board

# Ashby's documented public job-board API: unlike the GraphQL board query it returns
# description, publishedAt, department, workplaceType and compensation.
ASHBY_POSTING_API = "https://api.ashbyhq.com/posting-api/job-board/{slug}"


class AshbyAdapter:
    provider = "ashby"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        payload = get_json(
            ASHBY_POSTING_API.format(slug=board.board_identifier),
            params={"includeCompensation": "true"},
            client=self._client,
        )
        if not isinstance(payload, dict):
            raise ValueError(f"Unexpected Ashby payload type: {type(payload)}")
        listed = [j for j in payload.get("jobs") or [] if isinstance(j, dict) and j.get("isListed", True)]
        return parse_ashby_board(
            {"jobs": listed},
            board_slug=board.board_identifier,
            company_name=board.company_name,
        )
