# Job Matching Report

## Engine

- `modules/matching/score.py` → `scrubbed_profile_view` + `score_job_for_profile`  
- Protected keys stripped before score (`PROTECTED_KEYS`)  
- API returns `fit_score` + `fit_factors` on job cards when authenticated with profile/facts

## Live observations

| Check | Result |
| --- | --- |
| Fit score present with resume | PASS (e.g. score 63, 5 factors) |
| Factors explainable | PASS — non-empty `fit_factors` |
| Mei-Lin (Senior PM) top role | PASS — fit 96 for Senior Product Manager, Payments (`persona_smoke`) |
| Yuki (Designer) | PASS — 78 for Product Designer |
| Sofía (grad/ops) | PASS — lower 58 vs PM role |
| Determinism | Same inputs → stable scores in smoke (no LLM in scorer) |
| Discrimination via name/photo/age/gender/ethnicity/religion/nationality | Code asserts scrub; ranking view must not include protected attrs |

## Dataset

Seed jobs in Docker index: **3 active** jobs (Platform Engineer, Product Designer, Senior PM Payments — titles observed via smoke).

## Gaps

- No multi-dimensional filter UI (salary/remote/etc.) — NOT IMPLEMENTED  
- Small job corpus — matching quality not statistically validated  
- No A/B of score after preference edits beyond smoke  

## Verdict

Matching is **functional for MVP** with explainable factors and protected-attribute scrubbing. Not yet proven at scale.
