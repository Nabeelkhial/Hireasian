# Job Matching Engine

**Algorithm version:** `match-1.0`  
**Module:** `app/modules/matching/engine.py`

## Principles

1. Transparent, testable, versioned.
2. Hard requirements ≠ preferences.
3. Missing candidate data → `data_limitations`, not automatic rejection.
4. No protected characteristics.
5. Never invent job or candidate credentials.

## Dimensions & base weights

| Key | Weight | Notes |
| --- | ---: | --- |
| required_skills | 0.28 | Hard-fail if ≥3 listed skills and zero overlap |
| preferred_skills | 0.10 | Keyword soft overlap when job lacks structured skills |
| experience | 0.16 | Seniority proxy when years unknown |
| seniority | 0.10 | Bucket distance junior→lead |
| location | 0.14 | Cities/countries/remote eligibility |
| employment | 0.06 | When both sides present |
| salary | 0.08 | Only when both disclose numeric bands |
| freshness | 0.08 | Included only with candidate-side signal |

Weights are **renormalized** over available dimensions. Freshness alone never produces a score for empty profiles.

## Outputs (`GET /jobs/{id}/match`)

- `overall_score` (0–100 or null)
- `skills_matched` / `skills_missing`
- Experience, location, salary assessments
- `positive_signals` / `potential_concerns`
- `data_limitations`
- `hard_requirements_met`
- `ranking_signals` (weights used, completeness)
- `resume_gap` (review-only suggestions)

Legacy mobile bars still use `FitResult` via `explanation_to_fit`.

## Recommendations (`GET /recommendations`)

Modes: `best` | `recent` | `skills` | `markets` | `preferences`  
Excludes dismissed swipes and applications for the owner key. Each item includes `reason`.

## Evaluation

Dataset: `app/modules/matching/eval_cases.py` (strong/weak/mismatches/incomplete/missing salary).  
Tests: `tests/test_matching_engine.py`.
