from __future__ import annotations

import httpx

GREENHOUSE_BOARD_URL = "https://boards-api.greenhouse.io/v1/boards/{token}/jobs"


def fetch_greenhouse_board(board_token: str, *, client: httpx.Client | None = None) -> dict:
    """Fetch public Greenhouse board JSON. Prefer fixtures in tests."""
    url = GREENHOUSE_BOARD_URL.format(token=board_token)
    owns = client is None
    http = client or httpx.Client(timeout=30.0, headers={"User-Agent": "OpenJobClawIngestion/0.1"})
    try:
        response = http.get(url, params={"content": "true"})
        response.raise_for_status()
        return response.json()
    finally:
        if owns:
            http.close()
