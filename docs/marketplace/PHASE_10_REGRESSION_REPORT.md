# Phase 10 regression report — Marketplace measurement & ops

Date: 2026-12-02  
Audience: engineering + release  
Honesty policy: measured Compose baseline in `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`. **No fabricated traction.**

**Baseline snapshot (Compose Postgres):**

| Metric | Count |
| --- | --- |
| Candidates (registered) | ~20 (test emails) |
| Discoverable candidates | **0** |
| Sourced active jobs | **1614** |
| Employer jobs published | **0** |
| Verified orgs | **0** |
| ATS interviews / hires | **0** |

---

## 1. What existed before Phase 10

| Capability | State |
| --- | --- |
| Candidate + employer product APIs (Phases 1–9) | **Working** in Compose |
| Employer verification request (basic) + ops verify | **Present** — limited audit fields |
| `employer_analytics_events` | Org-scoped, sparse |
| Outbox + mixed event names | **Present** — not marketplace-unified |
| `capture()` analytics | Stub logger — **not queryable** in Postgres |
| Unified `marketplace_events` table | **NOT IMPLEMENTED** |
| Funnel / inventory ops APIs | **NOT IMPLEMENTED** |
| Activation checklists | **NOT IMPLEMENTED** |
| Match eval ≥100 pairs | **NOT IMPLEMENTED** (8 cases only) |
| Marketplace benchmark script | **NOT IMPLEMENTED** |

---

## 2. What was implemented

| Workstream | Deliverable |
| --- | --- |
| Event taxonomy | `marketplace-1.0` candidate + employer events, privacy filter, semantic rules |
| Durable events | `marketplace_events` + outbox `marketplace.*` |
| Emitters | Wired on auth, jobs (job_viewed), swipes, applications, resumes, employer lifecycle/ATS, ops verify, activation |
| Funnel analytics | Candidate + employer stages with numerator/denominator/period |
| Ops surfaces | Inventory + funnels (ops auth); public taxonomy |
| Verification ops | `organization_verification_applications` + queue + timestamps on org |
| Publish gate | Unverified → `pending_review` (no `job_published` event) |
| Activation | `GET /marketplace/me/activation`, `GET /marketplace/orgs/{id}/activation` |
| Match eval | `build_eval_dataset(≥100)`, offline `precision_at_k`, milestone 300 |
| Benchmark | `scripts/benchmark_marketplace.py` |
| Tests | `test_phase10_marketplace.py` |
| Docs | `docs/marketplace/*`, `docs/operations/PILOT_OPERATIONS_RUNBOOK.md` |

---

## 3. Files (major paths)

**API / modules**

- `services/api/app/modules/marketplace/taxonomy.py` — new
- `services/api/app/modules/marketplace/events.py` — new
- `services/api/app/modules/marketplace/funnel.py` — new
- `services/api/app/modules/marketplace/activation.py` — new
- `services/api/app/modules/marketplace/__init__.py` — new
- `services/api/app/models/marketplace.py` — new
- `services/api/app/api/v1/marketplace.py` — new router
- `services/api/app/main.py` — include marketplace router
- `services/api/app/models/__init__.py` — export models
- `services/api/app/api/v1/auth.py` — `candidate_registered`
- `services/api/app/api/v1/jobs.py` — `job_viewed`
- `services/api/app/api/v1/swipes.py`, `applications.py`, `resumes.py` — events
- `services/api/app/api/v1/employer.py` — employer events, verification application body, ATS stage events
- `services/api/app/api/v1/admin_ops.py` — verification queue, verify timestamps + `organization_verified`
- `services/api/app/models/employer.py` — `verification_requested_at`, `verification_decided_at`
- `services/api/app/modules/matching/eval_dataset/generate.py` — expand dataset
- `services/api/app/modules/matching/eval_dataset/metrics.py` — precision@K runner
- `services/api/scripts/benchmark_marketplace.py` — new
- `services/api/tests/test_phase10_marketplace.py` — new

**Docs**

- `docs/marketplace/PHASE_10_BASELINE_AUDIT.md` (pre-existing)
- `docs/marketplace/MARKETPLACE_EVENT_TAXONOMY.md`
- `docs/marketplace/MARKETPLACE_FUNNEL_ANALYTICS.md`
- `docs/marketplace/EMPLOYER_VERIFICATION_OPERATIONS.md`
- `docs/marketplace/CANDIDATE_ACTIVATION.md`
- `docs/marketplace/EMPLOYER_ACTIVATION.md`
- `docs/marketplace/MARKETPLACE_MATCH_EVALUATION.md`
- `docs/marketplace/MARKETPLACE_PERFORMANCE_REPORT.md`
- `docs/marketplace/PHASE_10_REGRESSION_REPORT.md` (this file)
- `docs/operations/PILOT_OPERATIONS_RUNBOOK.md`

**Application code:** unchanged in this documentation-only task from parent scope; implementation list reflects repo state audited for accuracy.

---

## 4. Database migration

| Revision | File |
| --- | --- |
| `20261202_0014` | `services/api/alembic/versions/20261202_0014_marketplace_events.py` |
| Revises | `20261202_0013` |

Creates:

- `marketplace_events` (+ indexes, unique `idempotency_key`)
- `organization_verification_applications`
- `organizations.verification_requested_at`, `verification_decided_at`

**Classification:** **IMPLEMENTED AND TESTED** (pytest + SQLite create_all in phase 10 suite)

---

## 5. API endpoints

Base: `/api/v1` unless noted.

| Endpoint | Role | Classification |
| --- | --- | --- |
| `GET /marketplace/taxonomy` | Public event catalog | **IMPLEMENTED AND TESTED** |
| `GET /marketplace/inventory` | Ops live counts | **IMPLEMENTED AND TESTED** |
| `GET /marketplace/funnels/candidate` | Ops candidate funnel | **IMPLEMENTED AND TESTED** |
| `GET /marketplace/funnels/employer` | Ops employer funnel | **IMPLEMENTED AND TESTED** |
| `GET /marketplace/me/activation` | Candidate checklist | **IMPLEMENTED AND TESTED** |
| `GET /marketplace/orgs/{org_id}/activation` | Employer checklist | **IMPLEMENTED AND TESTED** |
| `POST /employer/orgs/{org_id}/verification-request` | Structured application | **IMPLEMENTED AND TESTED** |
| `GET /ops/organizations/verification-queue` | Ops queue | **IMPLEMENTED AND TESTED** |
| `POST /ops/organizations/{org_id}/verify` | Manual verify/reject | **IMPLEMENTED AND TESTED** |

Existing routes now emit marketplace events (e.g. `GET /jobs/{id}`, employer publish, ATS stages) — **IMPLEMENTED AND TESTED** where covered by `test_phase10_marketplace.py`.

---

## 6. Tests

Exact results (2026-12-02):

```
services/api:       98 passed, 1 warning (~17s)
services/ingestion: 33 passed (~0.5s)
test_phase10_marketplace.py: included in API suite (taxonomy, events, funnels, verification, activation, ATS stage semantics, match eval ≥100)
```

**Match offline eval (synthetic, not production):** dataset_size=100, precision@K(k=10)=0.4, recall@K≈0.36, constraint_pass_rate=0.64, next_milestone=300. Incomplete/mismatch_location labels still score high in places — do **not** treat mean score as hire quality.

**Classification:** API/ingestion **IMPLEMENTED AND TESTED**.

---

## 7. Live integrations

| Integration | Evidence | Status |
| --- | --- | --- |
| **EMAIL** (Resend) | Empty `RESEND_API_KEY` in Compose env (Phase 9 report) | **BLOCKED** |
| **LLM** (OpenAI-compatible) | Empty `OPENAI_API_KEY` | **BLOCKED** |
| PostHog / external analytics sink | `capture()` stub | **BLOCKED** for warehouse parity |
| Production Postgres | Not connected in baseline audit | **NOT LIVE-VERIFIED** |

Marketplace events are **durable in Postgres** when migration applied — does not require email/LLM.

---

## 8. Security

| Item | Status |
| --- | --- |
| Ops funnel/inventory | `require_ops_auth` | **IMPLEMENTED AND TESTED** |
| Verification queue / verify | Ops router dependency | **IMPLEMENTED AND TESTED** |
| PII in event properties | Blocked keys in emit | **IMPLEMENTED AND TESTED** |
| Unverified publish | `pending_review` only | **IMPLEMENTED AND TESTED** |
| Domain auto-verify | Explicitly disabled | **IMPLEMENTED AND TESTED** |

---

## 9. Blockers

| Blocker | Classification |
| --- | --- |
| No historical backfill to `marketplace_events` | Funnels empty until new traffic — **by design** |
| Zero verified orgs / zero hires in baseline | Real metric — **not a bug** |
| Email/LLM keys empty | **BLOCKED** |
| Acquisition attribution | **NOT IMPLEMENTED** |
| Production deploy + migration on prod DB | **NOT LIVE-VERIFIED** |

---

## 10. Deployment

From repo root (same as Phase 9):

```bash
docker compose --env-file .env.docker up -d --build
```

- API entrypoint runs **`alembic upgrade head`** — applies `20261202_0014`.
- Set strong `HIREASIAN_OPS_TOKEN` before exposing ops routes.

Smoke:

1. `GET /api/v1/marketplace/taxonomy` → 200
2. `GET /api/v1/marketplace/inventory` without token → 401
3. With `X-Ops-Token` → inventory reflects real counts (~20 candidates, 1614 sourced jobs in Compose)

---

## 11. Rollback

| Layer | Action |
| --- | --- |
| Application | Deploy previous API image/git tag without marketplace router (loses new endpoints; old paths remain) |
| Database | `alembic downgrade -1` to `20261202_0013` **drops** `marketplace_events` and verification applications — **data loss**; backup first |
| Events | Stop emitting by rollback API; outbox `marketplace.*` messages cease |
| Ops | Unset token → ops 503 fail-closed |

If downgrade not possible: leave tables unused; funnel queries return zero — acceptable for emergency.

---

## 12. Master classification index

| Item | Status |
| --- | --- |
| `marketplace-1.0` taxonomy | **IMPLEMENTED AND TESTED** |
| `marketplace_events` + idempotency | **IMPLEMENTED AND TESTED** |
| Outbox `marketplace.*` | **IMPLEMENTED AND TESTED** |
| Funnel + inventory ops API | **IMPLEMENTED AND TESTED** |
| Activation APIs | **IMPLEMENTED AND TESTED** |
| Verification application + queue | **IMPLEMENTED AND TESTED** |
| Unverified publish gate | **IMPLEMENTED AND TESTED** |
| Match eval ≥100 offline | **IMPLEMENTED AND TESTED** |
| `benchmark_marketplace.py` | **IMPLEMENTED AND TESTED** (Compose local: jobs p95≈62ms; funnels p95≤25ms) |
| Email live send | **BLOCKED** |
| LLM live inference | **BLOCKED** |
| Production marketplace traction | **NOT MEASURED** (no prod DB) |
| Event backfill for Phase 1–9 actions | **NOT IMPLEMENTED** |
| Marketing-scale pilot | **NOT IMPLEMENTED** (runbook only) |
| PostHog sink | **NOT IMPLEMENTED** |