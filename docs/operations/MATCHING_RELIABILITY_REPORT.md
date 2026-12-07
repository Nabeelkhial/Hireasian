# Matching Reliability Report

**Sprint:** Candidate Quality Sprint 2  
**Date:** 2026-12-03  
**Algorithm:** `match-1.0` (frozen)  
**Candidate:** Mei-Lin Tan (payments PM) after confirm  
**Evidence:** `docs/operations/quality-sprint-2/sprint2_live.json`

---

## Frozen weights (unchanged)

From `services/api/app/modules/matching/engine.py`:

| Dimension | Weight |
| --- | --- |
| required_skills | 0.28 |
| preferred_skills | 0.10 |
| experience | 0.16 |
| seniority | 0.10 |
| location | 0.14 |
| employment | 0.06 |
| salary | 0.08 |
| freshness | 0.08 |

Pytest freeze/fairness/eval-scale: **Pass** (`MATCH_ALGORITHM_VERSION == match-1.0`, `W["required_skills"] == 0.28`).

**No weight changes and no candidate-specific skill stuffing.**

---

## Seeded jobs — after skill backfill (authoritative)

| Job | Structured skills | Mei-Lin overlap | Overall fit |
| --- | --- | --- | --- |
| Growth Product Manager (Lumen) | 7 skills | **5/7** | **75** |
| Senior Product Manager, Payments (Nova) | 5 skills | **3/5** | **69** |
| Staff Backend Engineer (Orbit) | 5 skills | **1/5** (SQL) | **39** |
| Product Designer (Bamboo) | 3 skills | **1/3** (Figma) | **48** |
| Platform Engineer (Harbor) | 4 skills | **0/4** | **22** |

All responses report `algorithm_version: match-1.0`.

### Before backfill (control)

Jobs missing structured `skills` fell back to soft keywords (`preferred_skills` dimension): Nova **71** (3 keyword hits), Bamboo **54**, Harbor **44**. After entrypoint title-based skill upsert, the same jobs use structured overlap and scores move accordingly (Harbor **44 → 22** with 0/4). Weights were not changed.

---

## Reliability observations

1. **Explainable skill dimension** when `job.skills` is populated (`required_skills` note like `5/7 structured skills overlap`).
2. **Scores fall** when structured skills exist and overlap is weak (Platform Engineer 0/4 → 22) — expected; we did **not** weaken scoring to inflate.
3. Entrypoint now upserts stable jobs with skills and backfills missing skills by title (`services/api/docker/entrypoint.sh`).

---

## Honesty

- Fit remains marketplace compatibility, not hire probability (UI copy unchanged).
- Missing location prefs still emit data limitations / non-penalized logistics dims.

---

## Gaps

1. Soft keyword path still appears when older rows lack skills — mitigated by seed backfill; keep monitoring ingestion `skills` enrichment.
2. Preferred_skills weight exists but preferred lists often empty — reserved dimension.

---

## Verdict

**Pass** — multi-job structured matching works under frozen Match-1.0 without score inflation.