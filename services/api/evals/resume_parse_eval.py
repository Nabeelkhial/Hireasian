"""Offline eval: resume parsing on 40 synthetic resumes with known answers. Free, seeded, no model.

    uv run python evals/resume_parse_eval.py [-v]

Varies section headings, skill separators, date formats and role-line layouts, and checks the
parser never produces facts the resume does not contain (no visa, salary or invented skills).
"""

from __future__ import annotations

import random
import sys

from app.services.resume_parse import parse_resume_text

NAMES = ["Priya Sharma", "Wei Chen", "Aisha Rahman", "Kenji Sato", "Maria Santos"]
EXP_HEAD = ["Experience", "WORK EXPERIENCE", "Professional Experience", "Employment History"]
SKILL_HEAD = ["Skills", "TECHNICAL SKILLS", "Core Skills", "Skills & Tools"]
EDU_HEAD = ["Education", "EDUCATION", "Academic Background"]
SEPS = [", ", " | ", " • ", "; "]
SKILLS = ["Python", "SQL", "Tableau", "Excel", "Java", "React", "AWS", "Docker", "Figma", "Salesforce"]
COMPANIES = ["Grab", "Shopee", "DBS Bank", "Careem", "Tokopedia", "Infosys"]
TITLES = ["Data Analyst", "Software Engineer", "Product Designer", "Account Manager"]
DATES = [
    ("Jan 2021 - Present", "Mar 2019 - Dec 2020"),
    ("2021 – Present", "2019 – 2020"),
    ("01/2021 - Current", "03/2019 - 12/2020"),
    ("January 2021 to Present", "March 2019 to December 2020"),
]
ROLE_LINE = [
    "{t}, {c} — {d}",
    "{t} | {c} | {d}",
    "{t} at {c} ({d})",
    "{c}\n{t}, {d}",
]


def make_cases(n: int = 40, seed: int = 11) -> list[dict]:
    rng = random.Random(seed)
    cases = []
    for i in range(n):
        name = NAMES[i % len(NAMES)]
        email = name.lower().replace(" ", ".") + "@example.com"
        skills = rng.sample(SKILLS, rng.randint(3, 6))
        d1, d2 = DATES[i % len(DATES)]
        layout = ROLE_LINE[(i // len(DATES)) % len(ROLE_LINE)]
        c1, c2 = rng.sample(COMPANIES, 2)
        t = rng.choice(TITLES)
        text = "\n".join([
            name, email, "",
            rng.choice(EXP_HEAD),
            layout.format(t=f"Senior {t}", c=c1, d=d1),
            "- Led weekly reporting for regional teams.",
            layout.format(t=t, c=c2, d=d2),
            "- Cut manual work by automating spreadsheets.",
            "",
            rng.choice(EDU_HEAD),
            "B.Sc. Computer Science, National University of Singapore, 2018",
            "",
            rng.choice(SKILL_HEAD),
            rng.choice(SEPS).join(skills),
        ])
        cases.append({"text": text, "email": email, "skills": {s.lower() for s in skills}, "roles": 2})
    return cases


FORBIDDEN_KINDS = {"visa", "work_authorization", "salary", "nationality", "gender", "age", "religion"}


def run(verbose: bool = False) -> dict:
    tp = fp = fn = roles_ok = email_ok = degree_ok = forbidden = employer_ok = 0
    misses = []
    cases = make_cases()
    for c in cases:
        facts = parse_resume_text(c["text"])
        got = {f.value.strip().lower() for f in facts if f.kind == "skill"}
        tp += len(got & c["skills"])
        fp += len(got - c["skills"])
        fn += len(c["skills"] - got)
        n_roles = sum(f.kind == "role" and f.confirmed for f in facts)  # skip "Likely targeting" guesses
        roles_ok += n_roles == c["roles"]
        email_ok += any(f.kind == "contact" and f.value == c["email"] for f in facts)
        degree_ok += any(f.kind == "degree" for f in facts)
        role_text = " ".join(f.value for f in facts if f.kind == "role")
        employer_ok += all(co in role_text for co in COMPANIES if co in c["text"])
        forbidden += sum(f.kind in FORBIDDEN_KINDS for f in facts)
        if got != c["skills"] or n_roles != c["roles"]:
            misses.append((c["text"], sorted(got - c["skills"]), sorted(c["skills"] - got), n_roles))
    n = len(cases)
    result = {
        "cases": n,
        "skill_precision": round(tp / max(1, tp + fp), 3),
        "skill_recall": round(tp / max(1, tp + fn), 3),
        "roles_exact": round(roles_ok / n, 3),
        "roles_keep_employer": round(employer_ok / n, 3),
        "email": round(email_ok / n, 3),
        "degree": round(degree_ok / n, 3),
        "forbidden_facts": forbidden,
    }
    print(result)
    if verbose:
        for text, extra, missing, nr in misses:
            print(f"- extra={extra} missing={missing} roles={nr}\n  " + text.replace("\n", "\n  "))
    return result


if __name__ == "__main__":
    run(verbose="-v" in sys.argv)
