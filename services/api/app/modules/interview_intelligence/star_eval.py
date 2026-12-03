"""Heuristic STAR structure scoring and unsupported-claim flags."""

from __future__ import annotations

import re
from typing import Any

from app.modules.job_resume_tailoring.integrity import _NUMBER_RE, blob_lower
from app.modules.profile.facts import confirmed_facts
from app.modules.interview_intelligence.versions import STAR_RULESET_VERSION

_SITUATION_MARKERS = re.compile(
    r"\b(when|while|at|during|on my team|in my role|previously|last year|quarter)\b",
    re.I,
)
_TASK_MARKERS = re.compile(
    r"\b(responsible|task|needed to|goal|objective|asked to|assigned)\b",
    re.I,
)
_ACTION_MARKERS = re.compile(
    r"\b(i |we |built|shipped|led|designed|implemented|created|fixed|improved|wrote|deployed)\b",
    re.I,
)
_RESULT_MARKERS = re.compile(
    r"\b(result|outcome|so that|which led|as a result|therefore|finally|ended up)\b",
    re.I,
)

_CORP_SUFFIX = re.compile(
    r"\b([A-Z][A-Za-z0-9]+(?:\s+[A-Z][A-Za-z0-9]+){0,3})\s+(?:Corp|Corporation|Inc|Ltd|LLC|GmbH)\b"
)
_AT_ORG = re.compile(r"\bat\s+([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2})\b")


def _allowed_numbers(facts: list[Any]) -> set[str]:
    allowed: set[str] = set()
    for f in confirmed_facts(facts):
        allowed |= set(_NUMBER_RE.findall(str(f.get("value") or "")))
    return allowed


def _blob_has_org(blob: str, name: str) -> bool:
    return name.lower() in blob


def _score_component(text: str, pattern: re.Pattern[str]) -> tuple[float, str]:
    hits = len(pattern.findall(text))
    if hits >= 2:
        return 0.9, "Clear"
    if hits == 1:
        return 0.65, "Add detail"
    return 0.25, "Missing"


def _length_score(text: str) -> tuple[float, str]:
    words = len(text.split())
    if words < 25:
        return 0.35, "Too short — aim for 2 min"
    if words < 60:
        return 0.75, "1 min, add one result"
    if words <= 220:
        return 0.85, "2 min, good"
    return 0.7, "Consider trimming"


def _numbers_score(text: str, facts: list[Any]) -> tuple[float, str, list[str]]:
    allowed = _allowed_numbers(facts)
    found = _NUMBER_RE.findall(text)
    flags: list[str] = []
    unsupported = [n for n in found if n not in allowed]
    if unsupported:
        flags.extend([f"Unsupported number '{n}' — not on your confirmed resume facts" for n in unsupported])
        return 0.4, "Verify numbers against resume", flags
    if found:
        return 0.85, "Grounded numbers", flags
    return 0.55, "Add one more", flags


def _employer_flags(text: str, facts: list[Any]) -> list[str]:
    flags: list[str] = []
    blob = blob_lower(facts)
    seen: set[str] = set()
    for match in _CORP_SUFFIX.finditer(text):
        name = match.group(1).strip()
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        if not _blob_has_org(blob, name):
            flags.append(f"Employer or org '{name}' not found in confirmed resume facts")
    for match in _AT_ORG.finditer(text):
        name = match.group(1).strip()
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        if not _blob_has_org(blob, name):
            flags.append(f"Employer or org '{name}' not found in confirmed resume facts")
    return flags


def evaluate_star_answer(
    *,
    answer_text: str,
    facts: list[Any],
) -> dict[str, Any]:
    text = (answer_text or "").strip()
    flags: list[str] = []

    sit_s, sit_l = _score_component(text, _SITUATION_MARKERS)
    task_s, task_l = _score_component(text, _TASK_MARKERS)
    act_s, act_l = _score_component(text, _ACTION_MARKERS)
    res_s, res_l = _score_component(text, _RESULT_MARKERS)
    len_s, len_l = _length_score(text)
    num_s, num_l, num_flags = _numbers_score(text, facts)
    flags.extend(num_flags)
    flags.extend(_employer_flags(text, facts))

    structure_score = round((sit_s + task_s + act_s + res_s) / 4, 2)
    overall = round((structure_score * 0.55 + len_s * 0.2 + num_s * 0.25), 2)

    unsupported_claim = len(flags) > 0

    return {
        "engine_version": STAR_RULESET_VERSION,
        "overall_score": overall,
        "unsupported_claim": unsupported_claim,
        "flags": flags,
        "dimensions": {
            "structure": {"score": structure_score, "label": sit_l if structure_score >= 0.7 else "Add STAR detail"},
            "specific_numbers": {"score": num_s, "label": num_l},
            "length": {"score": len_s, "label": len_l},
        },
        "star": {
            "situation": {"score": sit_s, "label": sit_l},
            "task": {"score": task_s, "label": task_l},
            "action": {"score": act_s, "label": act_l},
            "result": {"score": res_s, "label": res_l},
        },
        "disclaimer": "Practice feedback only. It does not predict how a real interviewer will score you.",
    }