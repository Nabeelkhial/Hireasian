# Job-Specific Resume Intelligence — evaluation

**Date:** 2026-12-02  
**Dataset:** `services/api/app/modules/job_specific_ri/eval/gold_pairs.json`  
**Pairs:** **110** synthetic labelled candidate/job pairs  
**Not production data.** Do not claim real-world accuracy beyond this validation.

## Coverage of scenarios

| Category | Included |
| --- | --- |
| Strong evidence matches | Yes |
| Partial / related | Yes |
| Claimed-only | Yes |
| Transferable | Yes |
| Missing evidence | Yes |
| False keyword (unsectioned body) | Yes |
| Contradictory / rejected review | Yes |
| Mandatory vs preferred | Yes |
| Occupational families | engineering, product, design, data, sales, security, ops, finance |
| Experience levels | junior, mid, senior, lead |
| Education / certification support | Yes |

## Metrics (local run)

| Metric | Result |
| --- | --- |
| Extraction precision | **1.00** |
| Extraction recall | **1.00** |
| Evidence mapping accuracy | **0.93** |
| False-keyword pass rate | **1.00** |
| Demonstrated vs claimed accuracy | **0.93** |
| Coverage reproducibility | **1.00** |
| Recommendation coverage (mandatory gaps) | **1.00** |
| Counterfactual fairness pass | **1.00** |

Measured by `app.modules.job_specific_ri.eval.metrics.evaluate_pairs` and asserted in `tests/test_job_specific_ri_eval.py`.

## Limitations

- Gold pairs are synthetic and taxonomy-aligned; messy real JDs will score lower.
- Mapping “accuracy” accepts listed alternate classifications where related/partial is ambiguous by design.
- No live employer ATS sample in this set.
- Fairness check verifies protected-attribute keys are not used as ranking features in the payload construction path; it is not a full demographic audit.

## Claim boundary

Validation supports **local deterministic behaviour** of `rj-2.0.0` on this gold set only.
