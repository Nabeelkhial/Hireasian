from __future__ import annotations

from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

# Tracking / analytics params stripped for canonical URL identity.
_DROP_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_id",
    "gclid",
    "fbclid",
    "mc_cid",
    "mc_eid",
    "ref",
    "source",
    "gh_src",
    "lever-source",
    "lever-origin",
}


def normalize_url(url: str | None) -> str | None:
    """Normalize URL for deduplication. Returns None for empty/invalid."""
    if not url or not isinstance(url, str):
        return None
    raw = url.strip()
    if not raw:
        return None
    if raw.startswith("//"):
        raw = "https:" + raw
    parts = urlsplit(raw)
    if not parts.scheme or not parts.netloc:
        return None
    scheme = parts.scheme.lower()
    if scheme not in {"http", "https"}:
        return None
    netloc = parts.netloc.lower()
    if netloc.startswith("www."):
        netloc = netloc[4:]
    path = parts.path or "/"
    # Collapse duplicate slashes; drop trailing slash except root
    while "//" in path:
        path = path.replace("//", "/")
    if path != "/" and path.endswith("/"):
        path = path[:-1]
    query_pairs = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if k.lower() not in _DROP_PARAMS
    ]
    query_pairs.sort(key=lambda kv: (kv[0], kv[1]))
    query = urlencode(query_pairs, doseq=True)
    return urlunsplit((scheme, netloc, path, query, ""))


def is_valid_http_url(url: str | None) -> bool:
    return normalize_url(url) is not None
