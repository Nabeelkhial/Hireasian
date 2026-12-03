# Resume Intelligence V2 — Step 3 test report

**Date:** 2026-12-02  
**Environment:** Local `uv` / pytest (SQLite in-memory for API tests)  
**Paid AI / external taxonomy APIs:** none  

---

## Commands and results

### RI v2 + resume + match + Phase 21/22

```bash
cd services/api
uv run pytest tests/test_resume_intelligence_v2.py \
  tests/test_resume_workflow.py \
  tests/test_resume_parse_markdown.py \
  tests/test_matching_engine.py \
  tests/test_intelligence_api.py \
  tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py -q --tb=line
```

**Result:** **66 passed**, 0 failed

### Fairness scrub helpers

```bash
uv run pytest tests/test_profile_sanitize.py tests/test_fit_scrubbed.py -q --tb=line
```

**Result:** **4 passed**

### Alembic

```bash
uv run alembic -c alembic.ini heads
```

**Result:** `20261202_0023 (head)`

---

## Coverage mapping

| Requirement | Test |
| --- | --- |
| Deterministic RQ | `test_resume_quality_deterministic` |
| Claimed vs demonstrated + dedupe | `test_claimed_vs_demonstrated_and_dedupe` |
| Cert ≠ competence | `test_certification_not_automatic_demonstration` |
| Transferable labelled | `test_transferable_labelled_inferred` |
| Related ≠ equivalent | `test_javascript_react_are_related_not_equivalent` |
| Chronology overlap | `test_overlap_not_double_counted` |
| Gap non-penalty | `test_gap_does_not_reduce_quality_vs_contiguous` |
| Counterfactual contact | `test_counterfactual_name_contact_does_not_change_rq` |
| API auth + review | `test_api_v2_analyze_auth_and_ownership` |
| Legacy intel route | `test_existing_resume_intelligence_route_still_works` |
| ≥30 fixtures | `test_labelled_eval_fixtures_min_30` |
| Phase 21/22 | included in suite above |

---

## Not tested

- Compose / live Postgres migration apply in this session  
- Mobile UI integration  
- Native device  
- Production deploy  
- Full ESCO/O*NET import  
- Browser E2E against `/v2`  

---

## Security / privacy notes exercised

- Unauthenticated `/v2` → 401/403  
- Snapshots scoped to authenticated candidate  
- Contact excluded from facts fingerprint for RQ identity  

---

## Known defects (unchanged)

- `match-1.0` missing_salary renormalisation → high overall score (out of scope)
