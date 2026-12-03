# Resume Intelligence V2 — Step 3.5 verification

**Date:** 2026-12-02  
**Mode:** Verify first; fix only confirmed defects  
**Environment:** Local Docker Compose (API + Postgres + Redis + Typesense + worker)  
**Production:** not touched  

---

## Status matrix

| Bucket | Items |
| --- | --- |
| **IMPLEMENTED** | Snapshot table + ORM; RI v2 analyze/quality/skills/review; historical list/get; idempotent analyze; negation-safe free-text extraction; monotonic snapshot ordering |
| **TESTED LOCALLY** | Pytest RI v2 + resume + match + intel + sanitize + Phase 21/22 (**73 passed**) |
| **TESTED AGAINST COMPOSE** | Live API E2E on Compose Postgres (**18/18** checks) |
| **MIGRATED LOCALLY** | Alembic `20261202_0023` applied to Compose Postgres |
| **NOT TESTED** | Production; mobile RI screens; native devices; paid AI; ESCO/O*NET import; browser E2E; load testing beyond 4 concurrent requests |
| **BLOCKED** | ESCO/O*NET licensing (unchanged) |
| **DEFERRED** | Career Potential; additional scoring engines; mobile integration; DB unique constraint on snapshot idempotency key; Redis/workers for RI |

**Not production-ready.** Stop after Step 3.5.

---

## 1. Baseline and safety

| Check | Result |
| --- | --- |
| Git tree | Dirty with prior local work (Phase 21/22, RI v2, mobile, etc.) — **preserved**; no reset |
| Compose services | API healthy after rebuild; Postgres/Redis/Typesense running |
| Pre-migration revision | `20261202_0022` (before apply); post-apply `20261202_0023` |
| Candidate rows before migrate | **72** |
| Secrets / `.env` | Not modified |
| Production DB | Not contacted |

---

## 2. Migration verification

**File:** `services/api/alembic/versions/20261202_0023_resume_intelligence_v2.py`

| Check | Result |
| --- | --- |
| Parent revision | `20261202_0022` |
| Creates | `resume_analysis_snapshots` |
| PK | `id` (uuid) |
| FK | `candidate_id → candidates.id ON DELETE CASCADE` |
| Indexes | `candidate_id`, `created_at`, `source_facts_revision`, composite `ix_ri_snap_cand_rev_engine` |
| Unique constraint on idempotency key | **No** (application-level reuse; deferred) |
| Downgrade | Drops indexes + table (destructive to snapshots only; does not touch `resume_facts`) |
| Apply command | `docker compose exec -T api uv run alembic -c alembic.ini upgrade head` |
| Post-apply revision | `20261202_0023 (head)` |
| Table present | Yes (`\d resume_analysis_snapshots`) |
| Existing candidates intact | **72 → 76** after isolated E2E registrations only (no wipe) |
| Snapshots after E2E | **14** rows / multiple test candidates |

Additive only. No destructive reset.

---

## 3. End-to-end API results (Compose)

Isolated synthetic candidates (`ri35*` emails). No real PII.

| # | Scenario | Result |
| --- | --- | --- |
| 1 | Unauthenticated `GET /v2` | **401** |
| 2 | Register + auth | Pass |
| 3 | Sparse facts analyze | Pass (`insufficient_evidence`, RQ `null`) |
| 4 | Analyze with facts | Pass (~30 ms) |
| 5 | Idempotent re-`POST /analyze` | Same `snapshot_id` |
| 6 | Concurrent 4× analyze | Same `snapshot_id` (unique=1) |
| 7 | Quality + skills endpoints | Pass |
| 8 | Confirm skill | New snapshot; review persisted |
| 9 | Reject skill | `rejected_by_candidate` bucket |
| 10 | Invalid decision payload | **422** |
| 11 | IDOR historical snapshot | **404** for other candidate |
| 12 | Fact mutation + `GET /v2` | New facts revision (no stale) |
| 13 | Rejection preserved across re-analyze | Pass |
| 14 | `GET /snapshots` + `GET /snapshots/{id}` | Pass |
| 15 | Negation: “No React mentioned” | React **not** extracted |

**Compose E2E:** **18 / 18 passed**

### Latest snapshot — precise definition

1. **Chronological latest (history):** among rows for `candidate_id`, order by `created_at DESC`, `id DESC`; first row. Used for carrying forward `skill_reviews`.  
2. **Current-facts analysis (API default):** `analyze_and_store(force=False)` returns an existing row matching  
   `(candidate_id, source_facts_revision=facts_fingerprint(resume_facts), engine_version, ruleset_version, skill_reviews)`  
   or inserts a new historical row.  
3. **`GET /me/resume-intelligence/v2`** always uses (2), so it never returns a chronologically-latest but factually stale snapshot after `PUT /resumes/facts`.  
4. **`refresh=true`** forces a new insert even when inputs match (ops/debug only).  
5. Historical rows remain readable via `/v2/snapshots` and `/v2/snapshots/{id}` (owner-scoped).

---

## 4. Snapshot integrity

| Property | Result |
| --- | --- |
| Identical input + engine versions reproducible | Pass (unit + Compose idempotent POST) |
| Unchanged facts → no unnecessary duplicate | Pass after fix (`force=False`) |
| Changed facts → new analysis state | Pass |
| Prior snapshots historically readable | Pass (list + get-by-id) |
| Ruleset / taxonomy versions recorded | Present on rows (`rq-2.0.0`, `tax-ha-native-2026.12.02`, `ri-v2.0.0`) |
| Concurrent requests do not corrupt | Pass (Compose 4-way; single snapshot) |
| Skill reviews persisted | Pass |
| Rejected ≠ candidate-confirmed fact | Pass (analysis layer only; facts unchanged) |
| Candidate-confirmed facts never overwritten by review | Pass |

---

## 5. Skill review lifecycle

Exercised on Compose + unit tests:

Extracted → confirm → reject → mutate authoritative fact → fresh analysis → historical get.

- Reviews live on snapshot JSON (`skill_reviews`), not on `resume_facts`.  
- Re-extract after fact change **preserves** prior reject/confirm map via `_latest_reviews`.  
- Rejected skills surface as `bucket=rejected_by_candidate` / `candidate_review=rejected`.  
- Confirmed facts (`confirmed: true` on facts) are not rewritten by skill review.

---

## 6. Evaluation quality assessment

**Dataset:** `services/api/tests/fixtures/resume_intelligence_v2/labelled_cases.json`  
**Size:** 36 synthetic cases (`ri-eval-2026.12.step3`)  
**Production leak:** none (fixtures referenced only under `tests/`)

### Independence

- Labels are **author-written alongside the engine**, not dual-reviewed gold.  
- **21 / 36** cases use only soft `min_demonstrated` (and optionally `rq_not_null`) floors.  
- The reported **1.00** `min_demonstrated` hit rate is a **soft recall proxy**, not precision/accuracy. **Do not treat as world-class accuracy.**

### Per-category (where `min_demonstrated` declared)

All 21 soft-proxy categories scored **1/1** on the floor check (early SWE, senior PM, sales, corridors PK/AE/SG/PH/IN/MY, etc.). That uniformity reflects weak expectations, not independent adjudication.

### Stricter expects

After negation fix, `js_react_related` (`must_not_auto_add_react_as_equivalent`) **passes**. Reproducibility of RQ/core: **0 failures** on 36 cases.

### Regression cases added

- `test_analyze_idempotent_and_stale_facts_refresh`  
- `test_skill_review_does_not_confirm_rejected_as_fact`  
- `test_negated_react_mention_not_extracted`

---

## 7. Performance (local Compose)

| Operation | Observed latency |
| --- | --- |
| First analyze (facts present) | ~30 ms |
| Idempotent re-analyze | ~21 ms |
| `GET /v2` after fact change | ~30 ms |
| Repeated `GET /v2` (p50 / max of 5) | ~27 ms / ~73 ms |
| Quality | ~24–192 ms (warm variance) |
| Skills | ~24 ms |

**Query shape:** per request ≈ fingerprint + latest reviews select + matching-snapshot select + optional insert. Skills live in JSON — **no per-skill N+1**. No Redis/queue added.

**Not optimised further** (no speculative caching).

---

## 8. Regression commands and results

```bash
cd services/api
uv run pytest tests/test_resume_intelligence_v2.py \
  tests/test_resume_workflow.py \
  tests/test_resume_parse_markdown.py \
  tests/test_matching_engine.py \
  tests/test_intelligence_api.py \
  tests/test_profile_sanitize.py \
  tests/test_fit_scrubbed.py \
  tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py -q --tb=line
```

**Result:** **73 passed**, 0 failed

| Invariant | Confirmed |
| --- | --- |
| `MATCH_ALGORITHM_VERSION` | `match-1.0` |
| intel-1.0 route | Still covered by `test_intelligence_api` / legacy RI route test |
| `resume_facts` SoT | Unchanged by skill review |
| `PROTECTED_KEYS` | `age, email, ethnicity, first, gender, last, name, nationality, phone, photo, religion` |
| Phase 21 / 22 | Suite green |

---

## 9. Defects found and fixes

| Defect | Severity | Fix |
| --- | --- | --- |
| `GET /v2` returned chronologically latest snapshot even when facts changed (stale) | High | Always `analyze_and_store(force=False)` on GET quality/skills/v2 |
| `POST /analyze` always `force=True` → duplicate snapshots; violated contract idempotency | High | Default idempotent reuse; concurrent Compose unique=1 |
| Historical `GET /snapshots` and `GET /snapshots/{id}` missing vs API contract | Medium | Added owner-scoped list + get |
| Same-second `created_at` ties → “latest” could be pre-review row → **silent review loss** | High | Monotonic `_next_created_at` + `(created_at, id)` order |
| “no React mentioned” extracted React (negation-blind substring) | Medium | Local negation window in `_terms_from_text` |

---

## 10. Outstanding limitations

- Soft eval proxy; no dual annotation; n=36 synthetic only.  
- Negation heuristic is local/simple (not full linguistic negation scope).  
- No DB unique constraint on idempotency tuple (app-level only).  
- No mobile wiring; no Career Potential; no ESCO/O*NET.  
- `match-1.0` missing_salary renormalisation known defect — **out of scope**, unchanged.  
- Compose candidate count grew by test registrations only.

---

## Exact anchors

| Item | Value |
| --- | --- |
| Migration head | `20261202_0023` |
| Engine / RQ / taxonomy | `ri-v2.0.0` / `rq-2.0.0` / `tax-ha-native-2026.12.02` |
| Local pytest (scoped) | **73 passed** |
| RI v2 unit file | **18 passed** (includes new regressions) |
| Compose E2E | **18 / 18** |
| Compose candidates after verify | **76** |
| Compose snapshots after verify | **14** |
