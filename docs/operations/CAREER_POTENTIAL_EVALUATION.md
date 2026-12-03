# Career Potential — Evaluation

**Engine:** `cp-2.0.0`  
**Cases:** `services/api/app/modules/career_potential/eval/cases.py` (≥120)  
**Test:** `tests/test_career_potential_eval.py`

## Coverage

Domains: software engineering, product, project, finance, sales, marketing, HR, operations, supply chain, design, customer support, data/analytics, cybersecurity, education, healthcare admin, consulting.

Personas: junior/mid/senior, career changers, freelancers, consultants, gaps, sparse/extensive resumes, claimed-only, project-demonstrated, non-traditional education.

## Metrics checked in harness

- Pathway include/exclude expectations
- No employability score
- Seniority inflation guard
- Unsupported recommendation content (no invented institutions)
- Prestige counterfactual pathway-set equality
- Career gaps not penalised

## Run

```bash
cd services/api && TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest tests/test_career_potential_eval.py tests/test_career_potential.py -q
```

**Do not** claim production-grade accuracy from synthetic labels alone.
