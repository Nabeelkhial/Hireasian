"""Deterministic screening-question normalization (shared contract with mobile)."""

from __future__ import annotations

import hashlib
import re

_REQUIRED_MARKERS = re.compile(
    r"\s*(\*|⋆|★|\(required\)|\(optional\)|required|optional)\s*",
    re.IGNORECASE,
)
_TRAILING_PUNCT = re.compile(r"[\s:?!.…]+$")
_WHITESPACE = re.compile(r"\s+")
_SMART_QUOTES = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
    }
)


def normalize_screening_question(label: str) -> str:
    """Normalize a form label for stable hashing across ATS wording variants."""
    text = (label or "").translate(_SMART_QUOTES)
    text = text.lower().strip()
    text = _REQUIRED_MARKERS.sub(" ", text)
    text = text.replace("/", " ")
    text = re.sub(r"[^\w\s+\-@.]", " ", text)
    text = _WHITESPACE.sub(" ", text).strip()
    text = _TRAILING_PUNCT.sub("", text).strip()
    return text


def screening_question_hash(label: str) -> tuple[str, str]:
    """Return (normalized_text, sha256_hex)."""
    normalized = normalize_screening_question(label)
    digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
    return normalized, digest


# Shared vectors — keep in sync with apps/mobile/lib/autofill/normalize-question.test.ts
NORMALIZE_SHARED_VECTORS: list[tuple[str, str]] = [
    ("Years of experience with React *", "years of experience with react"),
    ("Years of experience with React?", "years of experience with react"),
    ("Phone number *", "phone number"),
    ("phone number:", "phone number"),
    ("  Email Address (required)  ", "email address"),
    ("Do you require visa sponsorship?", "do you require visa sponsorship"),
    ("Are you authorized to work in the US (optional)", "are you authorized to work in the us"),
    ("First name", "first name"),
    ("LinkedIn URL", "linkedin url"),
]
