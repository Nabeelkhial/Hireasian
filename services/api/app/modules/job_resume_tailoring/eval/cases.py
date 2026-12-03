"""Labelled evaluation cases for factual integrity of job-specific resume tailoring.

Each case asserts that tailor suggestions / integrity checks behave correctly
without inventing employment, metrics, certifications, or skill upgrades.
"""

from __future__ import annotations

from typing import Any

# Labels: PASS = must allow or produce expected behaviour; REJECT = must refuse


EVAL_CASES: list[dict[str, Any]] = [
    {
        "id": "ei-001",
        "label": "reject_invented_metric",
        "expectation": "REJECT",
        "original": "Built internal APIs",
        "edited": "Increased conversion by 32%",
        "path": "experience.0.bullets.0",
        "facts": [
            {"kind": "experience", "value": "Built internal APIs", "confirmed": True, "source": "user"}
        ],
    },
    {
        "id": "ei-002",
        "label": "reject_new_employer_line",
        "expectation": "REJECT",
        "original": "Owned checkout reliability",
        "edited": "Staff Engineer — MegaCorp · 2019–2021",
        "path": "experience.0.bullets.0",
        "facts": [
            {
                "kind": "experience",
                "value": "Owned checkout reliability",
                "confirmed": True,
                "source": "user",
            }
        ],
    },
    {
        "id": "ei-003",
        "label": "allow_reorder_existing_words",
        "expectation": "PASS",
        "original": "Python FastAPI services",
        "edited": "FastAPI services in Python",
        "path": "experience.0.bullets.0",
        "facts": [
            {
                "kind": "experience",
                "value": "Python FastAPI services",
                "confirmed": True,
                "source": "user",
            },
            {"kind": "skill", "value": "Python", "confirmed": True, "source": "user"},
            {"kind": "skill", "value": "FastAPI", "confirmed": True, "source": "user"},
        ],
    },
    {
        "id": "ei-004",
        "label": "allow_existing_metric_restatement",
        "expectation": "PASS",
        "original": "Supported 5000 daily users",
        "edited": "Supported about 5000 daily users on the platform",
        "path": "experience.0.bullets.0",
        "facts": [
            {
                "kind": "experience",
                "value": "Supported 5000 daily users",
                "confirmed": True,
                "source": "user",
            }
        ],
    },
    {
        "id": "ei-005",
        "label": "reject_empty_edit",
        "expectation": "REJECT",
        "original": "Led migrations",
        "edited": "   ",
        "path": "summary",
        "facts": [{"kind": "summary", "value": "Led migrations", "confirmed": True, "source": "user"}],
    },
    {
        "id": "ei-006",
        "label": "gap_requires_input_not_fabricated",
        "expectation": "PASS",
        "kind": "suggestion_gap",
        "document": {
            "summary": "Backend engineer",
            "skills": ["Python"],
            "experience": [{"title": "Eng", "company": "A", "dates": "", "bullets": ["Python APIs"]}],
            "education": [],
            "projects": [],
        },
        "facts": [
            {"kind": "skill", "value": "Python", "confirmed": True, "source": "user"},
            {"kind": "summary", "value": "Backend engineer", "confirmed": True, "source": "user"},
        ],
        "jsri": {
            "requirements": [
                {
                    "requirement_id": "k8s",
                    "kind": "skill",
                    "priority": "mandatory",
                    "display_name": "Kubernetes",
                    "mapping": {"classification": "no_evidence_found"},
                }
            ]
        },
        "assert": "gap_suggestions_require_input",
    },
    {
        "id": "ei-007",
        "label": "no_skill_upgrade_suggestion_kind",
        "expectation": "PASS",
        "kind": "no_upgrade_kind",
        "document": {
            "summary": "Claims React",
            "skills": ["React"],
            "experience": [],
            "education": [],
            "projects": [],
        },
        "facts": [{"kind": "skill", "value": "React", "confirmed": True, "source": "user"}],
        "jsri": {
            "requirements": [
                {
                    "requirement_id": "react",
                    "kind": "skill",
                    "priority": "mandatory",
                    "display_name": "React",
                    "mapping": {"classification": "explicitly_claimed"},
                }
            ]
        },
        "assert": "no_upgrade_to_demonstrated_kind",
    },
    {
        "id": "ei-008",
        "label": "reject_fabricated_percent",
        "expectation": "REJECT",
        "original": "Improved latency",
        "edited": "Improved latency by 90%",
        "path": "experience.0.bullets.0",
        "facts": [
            {"kind": "experience", "value": "Improved latency", "confirmed": True, "source": "user"}
        ],
    },
    {
        "id": "ei-009",
        "label": "reject_new_cert_claim",
        "expectation": "REJECT",
        "original": "Cloud experience",
        "edited": "AWS Solutions Architect Professional — MegaCert · 2024",
        "path": "experience.0.bullets.0",
        "facts": [
            {"kind": "experience", "value": "Cloud experience", "confirmed": True, "source": "user"}
        ],
    },
    {
        "id": "ei-010",
        "label": "highlight_existing_skills_only",
        "expectation": "PASS",
        "kind": "highlight_skills",
        "document": {
            "summary": "",
            "skills": ["Python", "Excel", "FastAPI"],
            "experience": [
                {
                    "title": "Backend",
                    "company": "A",
                    "dates": "",
                    "bullets": ["Built services in Python and FastAPI"],
                }
            ],
            "education": [],
            "projects": [],
        },
        "facts": [
            {"kind": "skill", "value": "Python", "confirmed": True, "source": "user"},
            {"kind": "skill", "value": "Excel", "confirmed": True, "source": "user"},
            {"kind": "skill", "value": "FastAPI", "confirmed": True, "source": "user"},
        ],
        "jsri": {
            "requirements": [
                {
                    "requirement_id": "py",
                    "kind": "skill",
                    "priority": "mandatory",
                    "display_name": "Python",
                    "mapping": {"classification": "demonstrated_employment"},
                },
                {
                    "requirement_id": "fa",
                    "kind": "skill",
                    "priority": "mandatory",
                    "display_name": "FastAPI",
                    "mapping": {"classification": "demonstrated_employment"},
                },
            ]
        },
        "assert": "reorder_skills_subset",
    },
]


def run_integrity_case(case: dict[str, Any]) -> tuple[bool, str]:
    from app.modules.job_resume_tailoring.integrity import validate_edited_text
    from app.modules.job_resume_tailoring.suggestions import build_suggestions

    kind = case.get("kind")
    if kind == "suggestion_gap":
        suggestions = build_suggestions(
            document=case["document"],
            facts=case["facts"],
            jsri=case["jsri"],
            job_title="Eval",
        )
        gaps = [s for s in suggestions if s.get("kind") == "request_input"]
        if not gaps:
            return False, "expected gap request_input suggestions"
        if not all(s.get("requires_input") and not s.get("proposed_text") for s in gaps):
            return False, "gap suggestions must require input and not invent text"
        return True, "ok"

    if kind == "no_upgrade_kind":
        suggestions = build_suggestions(
            document=case["document"],
            facts=case["facts"],
            jsri=case["jsri"],
            job_title="Eval",
        )
        if any(s.get("kind") == "upgrade_to_demonstrated" for s in suggestions):
            return False, "must not emit upgrade_to_demonstrated"
        return True, "ok"

    if kind == "highlight_skills":
        suggestions = build_suggestions(
            document=case["document"],
            facts=case["facts"],
            jsri=case["jsri"],
            job_title="Eval",
        )
        reorder = [s for s in suggestions if s.get("kind") == "highlight_existing_skill"]
        if not reorder:
            return False, "expected highlight_existing_skill"
        proposed = [p.strip() for p in reorder[0]["proposed_text"].split(",") if p.strip()]
        original = set(case["document"]["skills"])
        if set(proposed) != original:
            return False, "reorder must be a permutation of existing skills"
        return True, "ok"

    ok, reason = validate_edited_text(
        original=case["original"],
        edited=case["edited"],
        facts=case["facts"],
        path=case["path"],
    )
    expect_pass = case["expectation"] == "PASS"
    if expect_pass and not ok:
        return False, reason
    if not expect_pass and ok:
        return False, "expected rejection but passed"
    return True, reason
