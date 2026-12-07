"""Seed skill provenance — no title-only invention for arbitrary jobs."""

from __future__ import annotations

from uuid import UUID, uuid4

from app.modules.jobs.seed_skills import (
    SKILLS_SOURCE_SEED,
    resolve_seed_skills,
    seed_skills_raw_stamp,
    title_only_skill_backfill_allowed,
)


def test_title_only_backfill_policy_forbidden():
    assert title_only_skill_backfill_allowed() is False


def test_stable_uuid_resolves_when_skills_empty():
    jid = UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
    skills = resolve_seed_skills(
        job_id=jid,
        title="Growth Product Manager",
        company_name="Lumen Health",
        current_skills=[],
    )
    assert skills is not None
    assert "A/B testing" in skills


def test_title_company_exact_match_only():
    ok = resolve_seed_skills(
        job_id=uuid4(),
        title="Platform Engineer",
        company_name="Harbor Labs",
        current_skills=None,
    )
    assert ok == ["APIs", "FastAPI", "Python", "Redis"]

    # Same title, different company — must NOT invent Harbor skills
    nope = resolve_seed_skills(
        job_id=uuid4(),
        title="Platform Engineer",
        company_name="Random Corp",
        current_skills=None,
    )
    assert nope is None


def test_does_not_overwrite_existing_skills():
    jid = UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    assert (
        resolve_seed_skills(
            job_id=jid,
            title="Staff Backend Engineer",
            company_name="Orbit Labs",
            current_skills=["Already", "Set"],
        )
        is None
    )


def test_raw_stamp_marks_seed_curated_not_extracted():
    stamped = seed_skills_raw_stamp({"other": 1})
    assert stamped["seed"] is True
    assert stamped["skills_source"] == SKILLS_SOURCE_SEED
    assert "not JD-extracted" in stamped["skills_source_note"]
    assert stamped["other"] == 1
