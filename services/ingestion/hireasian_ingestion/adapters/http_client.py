from __future__ import annotations

import httpx

DEFAULT_HEADERS = {"User-Agent": "OpenJobClawIngestion/0.2 (+https://openjobclaw.org)"}
DEFAULT_TIMEOUT = 30.0


def get_json(url: str, *, params: dict | None = None, client: httpx.Client | None = None) -> object:
    owns = client is None
    http = client or httpx.Client(timeout=DEFAULT_TIMEOUT, headers=DEFAULT_HEADERS)
    try:
        response = http.get(url, params=params)
        response.raise_for_status()
        return response.json()
    finally:
        if owns:
            http.close()


def post_json(
    url: str,
    *,
    json_body: dict,
    client: httpx.Client | None = None,
) -> object:
    owns = client is None
    http = client or httpx.Client(timeout=DEFAULT_TIMEOUT, headers=DEFAULT_HEADERS)
    try:
        response = http.post(url, json=json_body)
        response.raise_for_status()
        return response.json()
    finally:
        if owns:
            http.close()
