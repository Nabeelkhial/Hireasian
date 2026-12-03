from __future__ import annotations

import hashlib
import re
import unicodedata

_WS = re.compile(r"\s+")
_PUNCT = re.compile(r"[^\w\s+\-#./]", re.UNICODE)

# Common title noise tokens removed for normalized_title / fingerprint.
_TITLE_STOP = {
    "the",
    "a",
    "an",
    "and",
    "or",
    "of",
    "to",
    "for",
    "in",
    "on",
    "at",
    "with",
}


def normalize_whitespace(value: str | None) -> str:
    if not value:
        return ""
    text = unicodedata.normalize("NFKC", value)
    return _WS.sub(" ", text).strip()


def normalize_title(title: str | None) -> str:
    text = normalize_whitespace(title).lower()
    text = _PUNCT.sub(" ", text)
    tokens = [t for t in text.split() if t and t not in _TITLE_STOP]
    return " ".join(tokens)


def normalize_company(name: str | None) -> str:
    text = normalize_whitespace(name).lower()
    for suffix in (
        " incorporated",
        " inc.",
        " inc",
        " ltd.",
        " ltd",
        " llc",
        " plc",
        " co.",
        " company",
        " corp.",
        " corporation",
        " pte.",
        " pte",
        " private limited",
    ):
        if text.endswith(suffix):
            text = text[: -len(suffix)]
    return _WS.sub(" ", text).strip()


def normalize_location(location: str | None) -> str:
    text = normalize_whitespace(location).lower()
    text = text.replace(",,", ",")
    return text


def description_hash(description: str | None) -> str | None:
    text = normalize_whitespace(description).lower()
    if not text:
        return None
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def content_fingerprint(
    *,
    title: str,
    company_name: str,
    location: str | None,
    description: str | None,
) -> str:
    """Stable Layer-3 fingerprint (title + company + location + description)."""
    material = "|".join(
        [
            normalize_title(title),
            normalize_company(company_name),
            normalize_location(location),
            normalize_whitespace(description).lower()[:4000],
        ]
    )
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def soft_match_key(
    *,
    title: str,
    company_name: str,
    location: str | None,
) -> str:
    """Layer-4 candidate key — same company + similar title + location; not auto-merge alone."""
    material = "|".join(
        [
            normalize_company(company_name),
            normalize_title(title),
            normalize_location(location),
        ]
    )
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def title_token_jaccard(a: str, b: str) -> float:
    ta = set(normalize_title(a).split())
    tb = set(normalize_title(b).split())
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)
