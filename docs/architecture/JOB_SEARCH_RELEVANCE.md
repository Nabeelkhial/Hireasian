# Job Search Relevance

Transparent, measurable ranking — no opaque AI ranker in Phase 6.

## Sort modes

| `sort` | Behaviour |
| --- | --- |
| `recent` (default) | `fetched_at` descending |
| `relevance` | Typesense `_text_match` then recency; without `q`, may prefer fit when candidate present |
| `salary_desc` | `salary_max` desc (nulls last) |
| `fit` | Candidate fit score desc when authenticated; otherwise recent |

## Signals (logged / computable)

1. **Text relevance** — query match on title, normalized title, company, location, city, skills, industry, description.
2. **Skill overlap** — intersection of candidate skills and job `skills` (fit module).
3. **Candidate location preference** — soft boost when profile country matches `country_code` or remote eligibility (fit module; absent profile → no penalty).
4. **Workplace preference** — remote/hybrid/onsite alignment when stated.
5. **Experience / employment** — seniority and employment_type filters + fit factors.
6. **Recency** — `fetched_at` / published freshness.
7. **Data quality** — `location_confidence`, salary disclosure, verified source.

## Evaluation approach

- Filter unit tests: every supported filter alone and combined (`test_jobs_search_filters.py`).
- Geo unit tests: priority countries + remote + unknown (`test_geo_intelligence.py`).
- Live smoke: compare result counts for `q`, `country_code`, `workplace_type` against Postgres coverage.
- Zero-result rate: analytics event `job_search` with `zero_results` flag.

## Explicit non-goals

- Do not rank on name, photo, age, gender, ethnicity, religion, or nationality.
- Do not show match score as a chance of getting hired.
- Do not invent salary or location to improve “relevance.”
