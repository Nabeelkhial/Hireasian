# Marketplace match evaluation (offline)

Date: 2026-12-02  
Modules: `services/api/app/modules/matching/eval_dataset/`

## Scope

Offline evaluation of **match-1.0** ranking over **synthetic labeled pairs** — not production A/B, not employer funnel hire rate.

**Baseline:** Phase 9 had **8** hand-labeled cases (`eval_cases`). Phase 10 expands programmatic generation to **≥100** pairs with explicit negative labels.

## Dataset — `build_eval_dataset(target)`

File: `generate.py`

| Property | Detail |
| --- | --- |
| Minimum size | `target` default **100**; generator asserts `len(cases) >= target` in tests |
| **Next milestone** | **300** pairs (documented in `run_evaluation` output `next_milestone`) |
| Labels | Includes `strong` (positive), `weak`, `mismatch_skills`, `mismatch_seniority`, `mismatch_location`, `mismatch_remote`, `incomplete_profile` |
| Data nature | **Synthetic** profiles/jobs — not Compose candidates (20 test users) or sourced jobs |

Seed cases from `app.modules.matching.eval_cases.EVAL_CASES` are extended via combinatorial pools (skills, markets, seniority).

## Metrics — `run_evaluation(target=100, k=10)`

File: `metrics.py`

| Metric | Definition |
| --- | --- |
| `precision_at_k` | Among top **K** pairs by `overall_score`, fraction with label ∈ `{strong}` |
| `recall_at_k` | Positives in top K ÷ total positives in full ranked set |
| `positives_in_topk` / `negatives_in_topk` | Raw counts in top K |
| `constraint_pass_rate` | Fraction of cases meeting optional `expect_score_min` / `expect_score_max` |
| `by_label` | Per-label count and mean score |

Engine: `match_job_to_candidate` on in-memory `Job` objects — **no Typesense**.

## Policy — do not optimize only for higher scores

Documented in metric output `note`:

> Offline synthetic labels only — not production precision. **Do not optimize solely for higher mean scores.**

Practices:

1. Treat precision@K as a **regression guard**, not a marketing KPI.
2. When improving the engine, check **negative labels** (mismatches, incomplete profile) do not creep into top K.
3. Expand labeled set toward **300** before claiming marketplace match quality in pilot materials.
4. Never equate match score with probability of hire (design + product rule).

## Running locally

```bash
cd services/api
python -c "from app.modules.matching.eval_dataset.metrics import run_evaluation; import json; print(json.dumps(run_evaluation(100, 10), indent=2))"
```

Or pytest: `test_match_eval_dataset_size_and_metrics` in `test_phase10_marketplace.py`.

## What we do not claim

| Claim | Status |
| --- | --- |
| Offline precision@K (pre Phase 11 fix) | **0.40**; negatives_in_topk=3; constraint_pass_rate=0.64 |
| Offline precision@K (post Phase 11 fix, n=100, k=10) | **0.50**; recall@K≈0.45; **negatives_in_topk=0**; constraint_pass_rate=1.0 |
| Production precision@K | **NOT MEASURED** |
| Remaining ceiling | `missing_salary` ties at 100 with `strong` occupy top-K slots (labeling/metrics choice, not score inflation) |
| Employer hire correlation | **0 hires** in baseline ATS |
| Online learning from swipes | **NOT IMPLEMENTED** for match weights |