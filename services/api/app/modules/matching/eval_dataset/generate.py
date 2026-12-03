"""Generate labeled candidate/job pairs for match-1.0 evaluation.

Produces ≥100 synthetic pairs with explicit labels. Not production traffic.
"""

from __future__ import annotations

from typing import Any

from app.modules.matching.eval_cases import EVAL_CASES

SKILLS_POOLS = {
    "eng": ["Python", "Go", "SQL", "Kubernetes", "AWS", "Distributed Systems"],
    "pm": ["Roadmaps", "Payments", "SQL", "A/B Testing", "Stakeholder Management"],
    "design": ["Figma", "User Research", "Prototyping", "Design Systems"],
    "data": ["Python", "SQL", "Spark", "dbt", "Experimentation"],
    "nurse": ["Patient Care", "Nursing", "EMR"],
}

MARKETS = [
    ("Singapore", "SG", "hybrid"),
    ("Remote Asia", "SG", "remote"),
    ("Dubai", "AE", "onsite"),
    ("Bangalore", "IN", "hybrid"),
    ("San Francisco", "US", "onsite"),
    ("Jakarta", "ID", "hybrid"),
]

SENIORITY = [
    ("Junior", "junior", 1),
    ("Mid", "mid", 4),
    ("Senior (7+ years)", "senior", 8),
    ("Lead", "lead", 10),
]


def _base_profile(pool: str, seniority_idx: int, market_idx: int) -> dict[str, Any]:
    stage, _, years = SENIORITY[seniority_idx % len(SENIORITY)]
    city, _, mode = MARKETS[market_idx % len(MARKETS)]
    skills = SKILLS_POOLS[pool]
    roles = {
        "eng": ["Software Engineer"],
        "pm": ["Product Manager"],
        "design": ["Product Designer"],
        "data": ["Data Engineer"],
        "nurse": ["Nurse"],
    }[pool]
    return {
        "skills": skills[:4],
        "roles": roles,
        "locations": [city],
        "workModes": [mode.capitalize() if mode != "onsite" else "On-site"],
        "careerStage": stage,
        "industries": ["Technology"] if pool != "nurse" else ["Healthcare"],
        "salaryBand": {"min": 40000 + years * 8000, "max": 80000 + years * 12000, "currency": "USD"},
        "_years": years,
    }


def _job_from(pool: str, seniority_idx: int, market_idx: int, *, twist: str = "strong") -> dict[str, Any]:
    _, sen, _ = SENIORITY[seniority_idx % len(SENIORITY)]
    city, cc, mode = MARKETS[market_idx % len(MARKETS)]
    skills = list(SKILLS_POOLS[pool][:3])
    titles = {
        "eng": "Backend Engineer",
        "pm": "Product Manager",
        "design": "Product Designer",
        "data": "Data Engineer",
        "nurse": "Registered Nurse",
    }
    job: dict[str, Any] = {
        "title": f"{sen.title()} {titles[pool]}",
        "company_name": "EvalCo",
        "location": city,
        "country_code": cc,
        "workplace_type": mode,
        "seniority": sen,
        "skills": skills,
        "salary_min": 50000,
        "salary_max": 140000,
        "salary_currency": "USD",
        "description_text": " ".join(skills).lower(),
    }
    if twist == "mismatch_skills":
        job["skills"] = ["Quantum Computing", "FPGA", "Verilog"]
        job["title"] = "Hardware Engineer"
        job["description_text"] = "fpga verilog"
    elif twist == "mismatch_seniority":
        job["seniority"] = "lead"
        job["title"] = "Principal Architect"
    elif twist == "mismatch_location":
        job["location"] = "Reykjavik"
        job["country_code"] = "IS"
        job["workplace_type"] = "onsite"
    elif twist == "mismatch_remote":
        job["workplace_type"] = "onsite"
        job["location"] = "Tokyo"
        job["country_code"] = "JP"
    elif twist == "missing_salary":
        job.pop("salary_min", None)
        job.pop("salary_max", None)
        job.pop("salary_currency", None)
    elif twist == "cross_market":
        alt = MARKETS[(market_idx + 3) % len(MARKETS)]
        job["location"], job["country_code"], job["workplace_type"] = alt
    elif twist == "remote":
        job["workplace_type"] = "remote"
        job["location"] = "Remote"
    return job


def build_eval_dataset(target: int = 100) -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = [dict(c) for c in EVAL_CASES]
    pools = list(SKILLS_POOLS.keys())
    twists = [
        "strong",
        "weak",
        "mismatch_skills",
        "mismatch_seniority",
        "mismatch_location",
        "mismatch_remote",
        "incomplete_profile",
        "missing_salary",
        "cross_market",
        "remote",
    ]
    i = 0
    while len(cases) < target:
        pool = pools[i % len(pools)]
        twist = twists[i % len(twists)]
        sen_i = i % len(SENIORITY)
        mkt_i = (i * 2) % len(MARKETS)
        profile_sen_i = 0 if twist == "mismatch_seniority" else sen_i
        profile = _base_profile(pool, profile_sen_i, mkt_i)
        facts: list[Any] = []
        label = twist if twist != "strong" else "strong"
        expect_min = 50 if twist == "strong" else None
        expect_max = 55 if twist in ("weak", "mismatch_skills", "mismatch_seniority") else None
        hard_fail = twist in ("mismatch_skills", "weak")

        if twist == "incomplete_profile":
            profile = {"skills": [], "roles": [], "locations": []}
            label = "incomplete_profile"
            expect_max = 40
            hard_fail = False
        elif twist == "weak":
            profile["skills"] = ["Excel"]
            profile["roles"] = ["Coordinator"]
            label = "weak"
            expect_max = 50
            hard_fail = True

        job = _job_from(pool, sen_i, mkt_i, twist=twist if twist not in ("weak", "incomplete_profile") else "strong")
        if twist == "weak":
            job = _job_from("eng", 3, 4, twist="strong")
            job["skills"] = ["Python", "ML", "Distributed Systems"]
            job["seniority"] = "lead"

        case: dict[str, Any] = {
            "id": f"gen_{i:03d}_{pool}_{label}",
            "label": label,
            "profile": {k: v for k, v in profile.items() if not k.startswith("_")},
            "facts": facts,
            "job": job,
            "expect_hard_fail": hard_fail,
        }
        if expect_min is not None:
            case["expect_score_min"] = expect_min
        if expect_max is not None:
            case["expect_score_max"] = expect_max
        cases.append(case)
        i += 1
    return cases
