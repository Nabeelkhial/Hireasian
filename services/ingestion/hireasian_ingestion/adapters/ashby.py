from __future__ import annotations

import httpx

from hireasian_ingestion.adapters.base import BoardRef
from hireasian_ingestion.adapters.http_client import post_json
from hireasian_ingestion.normalize import NormalizedJob, parse_ashby_board

ASHBY_GQL = "https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobBoardWithTeams"

# Public job-board query used by Ashby career sites (no auth).
_JOB_BOARD_QUERY = """
query ApiJobBoardWithTeams($organizationHostedJobsPageName: String!) {
  jobBoard: jobBoardWithTeams(
    organizationHostedJobsPageName: $organizationHostedJobsPageName
  ) {
    jobPostings {
      id
      title
      locationName
      employmentType
      secondaryLocations {
        locationName
      }
    }
  }
}
"""


class AshbyAdapter:
    provider = "ashby"

    def __init__(self, client: httpx.Client | None = None) -> None:
        self._client = client

    def fetch_normalized(self, board: BoardRef) -> list[NormalizedJob]:
        payload = post_json(
            ASHBY_GQL,
            json_body={
                "operationName": "ApiJobBoardWithTeams",
                "variables": {"organizationHostedJobsPageName": board.board_identifier},
                "query": _JOB_BOARD_QUERY,
            },
            client=self._client,
        )
        if not isinstance(payload, dict):
            raise ValueError(f"Unexpected Ashby payload type: {type(payload)}")
        # Map locationName onto location-shaped fields for normalize.
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        board_data = data.get("jobBoard") if isinstance(data, dict) else None
        if isinstance(board_data, dict):
            postings = board_data.get("jobPostings") or []
            reshaped = []
            for p in postings:
                if not isinstance(p, dict):
                    continue
                item = dict(p)
                if not item.get("location") and item.get("locationName"):
                    item["location"] = item["locationName"]
                reshaped.append(item)
            payload = {"data": {"jobBoard": {"jobPostings": reshaped}}}
        return parse_ashby_board(
            payload,
            board_slug=board.board_identifier,
            company_name=board.company_name,
        )
