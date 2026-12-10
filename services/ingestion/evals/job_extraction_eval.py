"""Offline eval: job skill + salary extraction on 50 synthetic job posts with known answers.

Free and deterministic (seeded): no model is called, no real job or candidate data is used.
This is the baseline any AI job-intelligence step must beat before it may spend money.

    uv run python evals/job_extraction_eval.py          # summary
    uv run python evals/job_extraction_eval.py -v       # plus every miss
"""

from __future__ import annotations

import random
import sys

from hireasian_ingestion.enrichment import extract_skills, parse_salary

# canonical skill -> spellings employers use
SURFACES = {
    "go": ["Go", "Golang"],
    "postgres": ["PostgreSQL", "Postgres"],
    "kubernetes": ["Kubernetes", "k8s"],
    "react": ["React", "React.js"],
    "node": ["Node.js", "NodeJS"],
    "python": ["Python"],
    "typescript": ["TypeScript"],
    "java": ["Java"],
    "aws": ["AWS"],
    "docker": ["Docker"],
    "sql": ["SQL"],
    "excel": ["Excel", "Microsoft Excel"],
    "power bi": ["Power BI", "PowerBI"],
    "tableau": ["Tableau"],
    "machine learning": ["machine learning", "ML"],
    "salesforce": ["Salesforce"],
    "c++": ["C++"],
    "kafka": ["Kafka"],
    "figma": ["Figma"],
    "seo": ["SEO"],
}
SALARIES = [
    ("$120,000 - $150,000 per year", (120000.0, 150000.0, "USD", "YEAR")),
    ("USD 120k+", (120000.0, None, "USD", "YEAR")),
    ("£45-55k", (45000.0, 55000.0, "GBP", "YEAR")),
    ("$45/hour", (45.0, 45.0, "USD", "HOUR")),
    ("SGD 8,000 - 10,000 per month", (8000.0, 10000.0, "SGD", "MONTH")),
    ("AED 25k-30k monthly", (25000.0, 30000.0, "AED", "MONTH")),
    ("From $90,000", (90000.0, None, "USD", "YEAR")),
    ("MYR 4500 - 6000 per month", (4500.0, 6000.0, "MYR", "MONTH")),
    ("Competitive salary and equity.", (None, None, None, None)),
]
# Sentences that name no skill and no pay; extractors must ignore them.
TRAPS = [
    "We raised $12M in our Series A.",
    "You will own go-to-market for new regions.",
    "You excel at working with stakeholders.",
    "We trust our team to ship.",
    "Help us go live in three new markets.",
    "Our app has 2M users across 18 countries.",
]
TITLES = ["Software Engineer", "Data Analyst", "Product Designer", "Growth Marketer", "Platform Engineer"]


def make_cases(n: int = 50, seed: int = 7) -> list[dict]:
    rng = random.Random(seed)
    cases = []
    for i in range(n):
        skills = rng.sample(sorted(SURFACES), rng.randint(2, 5))
        mentions = [rng.choice(SURFACES[s]) for s in skills]
        pay_text, pay = SALARIES[i % len(SALARIES)]
        text = (
            f"{rng.choice(TRAPS)} You will work with {', '.join(mentions[:-1])} and {mentions[-1]}. "
            f"{rng.choice(TRAPS)} Compensation: {pay_text}"
        )
        cases.append({"title": rng.choice(TITLES), "text": text, "skills": set(skills), "salary": pay})
    return cases


def run(verbose: bool = False) -> dict:
    tp = fp = fn = exact = pay_ok = 0
    misses = []
    cases = make_cases()
    for c in cases:
        got = set(extract_skills(c["title"], c["text"]))
        tp += len(got & c["skills"])
        fp += len(got - c["skills"])
        fn += len(c["skills"] - got)
        exact += got == c["skills"]
        pay = parse_salary(c["text"])
        pay_ok += pay == c["salary"]
        if got != c["skills"] or pay != c["salary"]:
            misses.append((c["text"], sorted(got - c["skills"]), sorted(c["skills"] - got), pay, c["salary"]))
    result = {
        "cases": len(cases),
        "skill_precision": round(tp / max(1, tp + fp), 3),
        "skill_recall": round(tp / max(1, tp + fn), 3),
        "skill_exact_set": round(exact / len(cases), 3),
        "salary_exact": round(pay_ok / len(cases), 3),
    }
    print(result)
    if verbose:
        for text, extra, missing, pay, want in misses:
            print(f"- extra={extra} missing={missing} salary={pay} want={want}\n  {text}")
    return result


if __name__ == "__main__":
    run(verbose="-v" in sys.argv)
