"""Regression for RESUME-08: markdown ### experience roles must be extracted."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.modules.profile.resume_ready import has_enough_confirmed_facts
from app.services.resume_parse import parse_resume_text

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures" / "personas"

SOFIA_CV = (FIXTURES / "sofia-reyes" / "cv.md").read_text(encoding="utf-8")

# Ground truth for Sofía Reyes (BUG-001 / RESUME-08)
SOFIA_EXPECTED_ROLES = [
    "Product Operations Intern — Island Cart (Manila)",
    "Campus Ambassador — Local fintech meetup",
]
SOFIA_EXPECTED_EXPERIENCE_SNIPPETS = [
    "catalog ops",
    "SQL queries",
    "student events",
]


def _kinds(facts) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for f in facts:
        out.setdefault(f.kind, []).append(f.value)
    return out


def test_sofia_markdown_extracts_h3_roles_and_bullets():
    facts = parse_resume_text(SOFIA_CV)
    by = _kinds(facts)

    assert "contact" in by
    assert any("sofia.reyes@example.com" in v for v in by["contact"])

    roles = by.get("role", [])
    confirmed_roles = [f.value for f in facts if f.kind == "role" and f.confirmed]
    assert confirmed_roles, "expected confirmed employment roles"

    for title in SOFIA_EXPECTED_ROLES:
        assert any(title in r for r in confirmed_roles), f"missing role: {title}; got {confirmed_roles}"

    # Dates attached when present
    assert any("2024" in r for r in confirmed_roles)

    experience = by.get("experience", [])
    blob = " ".join(experience).lower()
    for snip in SOFIA_EXPECTED_EXPERIENCE_SNIPPETS:
        assert snip.lower() in blob, f"missing bullet snippet {snip!r}"

    assert any(f.kind == "degree" for f in facts)
    assert any(f.kind == "skill" for f in facts)

    as_dicts = [
        {
            "kind": f.kind,
            "value": f.value,
            "source": f.source,
            "confirmed": f.confirmed,
            "evidence": f.evidence,
        }
        for f in facts
        if f.confirmed
    ]
    assert has_enough_confirmed_facts(as_dicts) is True


def test_sofia_does_not_hallucinate_employers():
    facts = parse_resume_text(SOFIA_CV)
    roles = " ".join(f.value for f in facts if f.kind == "role" and f.confirmed).lower()
    assert "google" not in roles
    assert "meta" not in roles
    assert "island cart" in roles
    assert "fintech meetup" in roles


@pytest.mark.parametrize(
    "persona_id,min_roles",
    [
        ("arjun-patel", 2),
        ("mei-lin-tan", 2),
        ("yuki-nakamura", 2),
        ("aisha-rahman", 2),
        ("sofia-reyes", 2),
    ],
)
def test_persona_markdown_cvs_yield_roles(persona_id: str, min_roles: int):
    path = FIXTURES / persona_id / "cv.md"
    text = path.read_text(encoding="utf-8")
    facts = parse_resume_text(text)
    confirmed_roles = [f for f in facts if f.kind == "role" and f.confirmed]
    assert len(confirmed_roles) >= min_roles, [f.value for f in confirmed_roles]


def test_same_line_role_with_dates_still_works():
    text = """# Aisha Khan
aisha@example.com

## Experience
Senior PM, Payments - 2020 - Present
Built roadmaps for fintech.

## Skills
Python, SQL
"""
    facts = parse_resume_text(text)
    roles = [f.value for f in facts if f.kind == "role" and f.confirmed]
    assert any("Senior PM" in r or "Payments" in r for r in roles)
    assert any("2020" in r for r in roles)


def test_month_year_date_range_line():
    text = """## Experience
### Product Intern — Acme
Jan 2024 – Jun 2024
- Did things
"""
    facts = parse_resume_text(text)
    roles = [f.value for f in facts if f.kind == "role" and f.confirmed]
    assert len(roles) >= 1
    assert any("Product Intern" in r for r in roles)
    assert any("2024" in r for r in roles)
