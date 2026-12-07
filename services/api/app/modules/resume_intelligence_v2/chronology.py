"""Chronology primitives — no gap penalties, no invented dates, no age inference."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date
from typing import Any

_MONTHS = {
    "jan": 1,
    "january": 1,
    "feb": 2,
    "february": 2,
    "mar": 3,
    "march": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "aug": 8,
    "august": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
}

_RANGE_RE = re.compile(
    r"(?P<s>(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|"
    r"aug(?:ust)?|sep(?:tember)?|sept|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+)?"
    r"(?P<sy>20\d{2}|19\d{2})"
    r"\s*[–\-—to]+\s*"
    r"(?P<e>(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|"
    r"aug(?:ust)?|sep(?:tember)?|sept|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+)?"
    r"(?P<ey>20\d{2}|19\d{2}|present|now|current)",
    re.I,
)


@dataclass
class ParsedBound:
    year: int | None
    month: int | None
    precision: str  # year|month|unknown
    is_present: bool = False


def parse_bound(token: str) -> ParsedBound:
    t = (token or "").strip().lower()
    if t in ("present", "now", "current", ""):
        return ParsedBound(year=None, month=None, precision="unknown", is_present=True)
    m = re.match(
        r"(?:(?P<mon>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|"
        r"aug(?:ust)?|sep(?:tember)?|sept|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+)?"
        r"(?P<y>20\d{2}|19\d{2})",
        t,
        re.I,
    )
    if not m:
        return ParsedBound(None, None, "unknown")
    mon = _MONTHS.get((m.group("mon") or "").lower().rstrip("."), None) if m.group("mon") else None
    year = int(m.group("y"))
    return ParsedBound(year, mon, "month" if mon else "year")


def extract_range(text: str) -> tuple[ParsedBound | None, ParsedBound | None, str]:
    """Return (start, end, ambiguity)."""
    m = _RANGE_RE.search(text or "")
    if not m:
        # year only
        ys = re.findall(r"(20\d{2}|19\d{2})", text or "")
        if len(ys) == 1:
            return ParsedBound(int(ys[0]), None, "year"), None, "missing_end"
        if len(ys) >= 2:
            return ParsedBound(int(ys[0]), None, "year"), ParsedBound(int(ys[1]), None, "year"), "year_pair"
        return None, None, "missing_dates"
    start = parse_bound(f"{m.group('s') or ''}{m.group('sy')}")
    end_raw = m.group("ey")
    if end_raw.lower() in ("present", "now", "current"):
        end = ParsedBound(None, None, "unknown", is_present=True)
    else:
        end = parse_bound(f"{m.group('e') or ''}{end_raw}")
    return start, end, "ok"


def _to_month_index(b: ParsedBound, *, end: bool) -> int | None:
    if b.is_present:
        today = date.today()
        return today.year * 12 + today.month
    if b.year is None:
        return None
    month = b.month if b.month is not None else (12 if end else 1)
    return b.year * 12 + month


def merge_intervals(ranges: list[tuple[int, int]]) -> list[tuple[int, int]]:
    if not ranges:
        return []
    ranges = sorted(ranges)
    out = [ranges[0]]
    for a, b in ranges[1:]:
        la, lb = out[-1]
        if a <= lb + 1:
            out[-1] = (la, max(lb, b))
        else:
            out.append((a, b))
    return out


def analyze_chronology(facts: list[dict[str, Any]]) -> dict[str, Any]:
    intervals: list[dict[str, Any]] = []
    employment_months: list[tuple[int, int]] = []
    project_months: list[tuple[int, int]] = []
    trace: list[str] = []

    for i, f in enumerate(facts):
        kind = str(f.get("kind") or "").lower()
        value = str(f.get("value") or f.get("text") or "")
        # Only employment/project-shaped facts — never summary/cert/skill blobs
        # that happen to contain a year (e.g. "PMP (2026)").
        if kind not in ("role", "experience", "project", "employment"):
            continue
        source = str(f.get("source") or "").lower()
        if kind == "role" and (
            source == "ai_guessed" or f.get("confirmed") is False
        ):
            continue
        interval_kind = "project" if kind == "project" else "employment"
        if kind == "experience" and not _RANGE_RE.search(value):
            continue  # bullets without dates
        start, end, amb = extract_range(value)
        if start is None:
            intervals.append(
                {
                    "fact_index": i,
                    "interval_kind": interval_kind,
                    "ambiguity_state": amb or "missing_dates",
                    "months_credited": None,
                    "raw": value[:200],
                }
            )
            trace.append(f"fact[{i}]: unknown dates — not credited")
            continue
        if end is None:
            end = ParsedBound(None, None, "unknown", is_present=True)
            amb = "assumed_present_missing_end"
        s_idx = _to_month_index(start, end=False)
        e_idx = _to_month_index(end, end=True)
        months = None
        if s_idx is not None and e_idx is not None and e_idx >= s_idx:
            months = e_idx - s_idx + 1
            pair = (s_idx, e_idx)
            if interval_kind == "project":
                project_months.append(pair)
            else:
                employment_months.append(pair)
        intervals.append(
            {
                "fact_index": i,
                "interval_kind": interval_kind,
                "start": {"year": start.year, "month": start.month, "precision": start.precision},
                "end": {
                    "year": end.year,
                    "month": end.month,
                    "precision": end.precision,
                    "is_present": end.is_present,
                },
                "ambiguity_state": amb,
                "months_credited": months,
                "raw": value[:200],
            }
        )
        trace.append(f"fact[{i}]: {interval_kind} months={months} amb={amb}")

    emp_merged = merge_intervals(employment_months)
    proj_merged = merge_intervals(project_months)
    emp_total = sum(b - a + 1 for a, b in emp_merged) if emp_merged else None
    proj_total = sum(b - a + 1 for a, b in proj_merged) if proj_merged else None

    # Overlap detection (employment only)
    overlaps = []
    sorted_emp = sorted(employment_months)
    for i in range(len(sorted_emp)):
        for j in range(i + 1, len(sorted_emp)):
            a1, b1 = sorted_emp[i]
            a2, b2 = sorted_emp[j]
            if a2 <= b1:
                overlaps.append({"a": sorted_emp[i], "b": sorted_emp[j]})

    return {
        "version": "chrono-2.0.0",
        "intervals": intervals,
        "total_calendar_months_nonoverlap_employment": emp_total,
        "total_calendar_months_nonoverlap_projects": proj_total,
        "overlapping_employment_pairs": len(overlaps),
        "overlaps": overlaps[:20],
        "gaps_noted": False,  # gaps never scored; not listed as penalties
        "trace": trace,
        "notes": [
            "Employment gaps are not penalised.",
            "Projects are not counted as employment.",
            "Overlapping employment months are unioned (not double-counted).",
            "Missing dates remain unknown — not invented.",
        ],
    }
