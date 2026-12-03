from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import get_json
from hireasian_ingestion.normalize import NormalizedJob, parse_smartrecruiters_board

SR_URL = "https://api.smartrecruiters.com/v1/companies/{company_id}/postings"


class SmartRecruitersAdapter:
    provider = "smartrecruiters"

    def __init__(self, client: httpx.Client | None = None, *, page_size: int = 100) -> None:
        self._client = client
        self._page_size = page_size

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        url = SR_URL.format(company_id=board.board_identifier)
        offset = 0
        all_jobs: list[NormalizedJob] = []
        while True:
            payload = get_json(
                url,
                params={"limit": self._page_size, "offset": offset},
                client=self._client,
            )
            if not isinstance(payload, dict):
                raise ValueError(f"Unexpected SmartRecruiters payload type: {type(payload)}")
            page = parse_smartrecruiters_board(
                payload,
                company_id=board.board_identifier,
                company_name=board.company_name,
            )
            all_jobs.extend(page)
            total = int(payload.get("totalFound") or payload.get("total") or 0)
            offset += self._page_size
            if not page or (total and offset >= total) or len(page) < self._page_size:
                break
        return all_jobs
