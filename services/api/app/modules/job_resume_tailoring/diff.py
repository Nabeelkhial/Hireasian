"""Token-level text diff for tailoring suggestions (pure, no DB)."""

from __future__ import annotations

import re
from difflib import SequenceMatcher

_TOKEN_RE = re.compile(r"\s+|[\w'’-]+|[^\w\s]")


def tokenize(text: str | None) -> list[str]:
    return _TOKEN_RE.findall(text or "")


def diff_tokens(original: str | None, proposed: str | None) -> list[dict[str, str]]:
    """Return ``[{op: equal|insert|delete, text}]`` with adjacent same-op runs merged."""
    a = tokenize(original)
    b = tokenize(proposed)
    if not a and not b:
        return []

    out: list[dict[str, str]] = []

    def push(op: str, tokens: list[str]) -> None:
        if not tokens:
            return
        text = "".join(tokens)
        if out and out[-1]["op"] == op:
            out[-1]["text"] += text
        else:
            out.append({"op": op, "text": text})

    for tag, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            push("equal", a[i1:i2])
        elif tag == "delete":
            push("delete", a[i1:i2])
        elif tag == "insert":
            push("insert", b[j1:j2])
        else:  # replace
            push("delete", a[i1:i2])
            push("insert", b[j1:j2])
    return out
