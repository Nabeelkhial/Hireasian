# Phase 10 — Marketplace Baseline Audit

Date: 2026-12-02  
Environment measured: **Docker Compose Postgres** (`hireasian` DB on `hireasian-postgres-1`)  
Method: live SQL via `docker compose exec postgres psql`  
Honesty: counts are from this environment only. This is **not** production traffic.

## 1. Prior phase state (reuse)

| Area | Status after Phase 9 |
| --- | --- |
| Candidate auth / onboarding / resume | Working |
| Job discovery (SQL + Typesense jobs_v3) | Working |
| match-1.0 + intelligence | Working (8 labeled eval cases) |
| Swipes / saved / applications | Working |
| Employer org / ATS / talent / web UI | Working |
| Analytics `capture()` | Stub logger only — **no PostHog sink** |
| Employer analytics events | Org-scoped Postgres rows |
| Outbox | Transactional; mixed domain events |
| Email / LLM | Interfaces present; **BLOCKED** without keys |
| Ops auth | Token-gated |

## 2. Measured baseline counts (Compose DB)

| Metric | Count | Definition used | Notes |
| --- | --- | --- | --- |
| Registered candidates | **20** | `COUNT(*) FROM candidates` | All emails match `@example.com` / test-like |
| Active candidates | **19** | `deleted_at IS NULL` | 1 soft-deleted |
| Complete candidate profiles | **13** | `resume_status='ready'` AND non-empty `profile` JSON | Heuristic — not a product “onboarding_completed” event yet |
| Discoverable candidates | **0** | `discoverable_to_employers = true` | Opt-in default false (correct) |
| Active sourced jobs | **1614** | `ownership='sourced' AND is_active` | Ingestion supply |
| Active employer-owned published jobs | **0** | `ownership='employer' AND posting_status='published' AND is_active` | — |
| Employer jobs pending review | **1** | `ownership='employer' AND posting_status='pending_review'` | Unverified org publish path |
| Verified employers (orgs) | **0** | `verification_status='verified'` | 1 org total, status `unverified` |
| Organizations total | **1** | `organizations` | Name `Phase8 Co` |
| Employer users | **1** | `employer_users` | `phase8_*@example.com` |
| Candidate applications (row count) | **7** | `applications` | 6 `awaiting_approval`, 1 `applied` |
| Applications submitted-ish | **1** | `status IN ('applied',…)` OR `confirmed` | Strict confirmation rare |
| Employers receiving ATS applications | **0** | `COUNT(DISTINCT organization_id) FROM ats_applications` | No ATS rows |
| Interviews (ATS stage) | **0** | `ats_applications.stage='interview'` | — |
| Hires (ATS stage) | **0** | `ats_applications.stage='hired'` | — |
| Swipes | **15** | `swipes` | 10 interested, 2 priority, 3 pass |
| Outbox `candidate.registered` | **20** | outbox event_type | Aligns with registrations |
| Employer analytics | **1** | `job_publish` only | Sparse |

### Test vs production data

| Marker | Count / evidence | Classification |
| --- | --- | --- |
| Bootstrap demo jobs (Nova/Harbor/Bamboo or example.com apply URLs) | **3** | **Test / seed** |
| Candidate emails matching `@example.com` / test patterns | **20 / 20** | **Test / local** — treat entire candidate set as non-production |
| Employer org `Phase8 Co` | **1** | **Test** |
| Sourced jobs from ingestion | **1614** | **Local ingested supply** — not live employer demand |
| True production marketplace | **UNKNOWN** | No production DB connected in this audit |

**Conclusion:** This Compose environment has **no measurable organic two-sided marketplace traction**. Supply is almost entirely sourced jobs; employer demand side is a single unverified test org; ATS funnel is empty.

## 3. Metrics that are UNKNOWN today

| Metric | Why UNKNOWN |
| --- | --- |
| Production registered candidates / jobs / applications | No production DB in scope |
| Acquisition source / campaign attribution | Not persisted on candidates/employers |
| Cohort retention (D7/D30) | No durable marketplace event store with cohorts |
| Time-to-first-review / time-to-hire | ATS history exists in schema but **0 rows**; no reporting job |
| Employer response rate | Requires message/ATS review timestamps at scale |
| Interview scheduled (calendar) | Stage-only; no calendar integration |
| Job view → apply conversion | `job_click` logged via stub `capture()` only — not queryable in Postgres |
| Email delivery rates | Provider **BLOCKED** |
| Match precision@K in production | Only 8 offline eval cases; no online labels |

## 4. Gaps blocking marketplace measurement

1. **No unified marketplace event taxonomy** — outbox + employer_analytics + stub `capture()` use incompatible names.
2. **No idempotent analytics store** for candidate funnel stages (registration → apply).
3. **Verification ops** exist (request + ops verify) but lack structured application payload, decision timestamps, and runbook-grade audit fields.
4. **Activation guidance APIs** missing for candidate completeness and employer first-job checklist.
5. **Match eval dataset** too small (8 cases) for precision@K claims.
6. **Performance baselines** not measured for talent search / dashboard / funnel queries.

## 5. Non-negotiables for Phase 10 implementation

- Do not fabricate users, jobs, applications, or conversions.
- Do not count views as applications; shortlists as interviews; offers as hires.
- Do not auto-verify orgs from email domain.
- Discoverability remains opt-in; discovery must work without it.
- Preserve Phase 1–9 API contracts.
- Mark credentials-missing email paths **BLOCKED**.

## 6. Implementation order

1. Marketplace event system + migration  
2. Funnel analytics (definitions with numerator/denominator/period)  
3. Verification operations enrichment  
4. Candidate + employer activation surfaces  
5. Email notification wiring (blocked without keys)  
6. Expand match eval ≥100 pairs  
7. Latency benchmarks  
8. Pilot runbook + regression report  

**Audit complete — implementation may proceed from this document.**
