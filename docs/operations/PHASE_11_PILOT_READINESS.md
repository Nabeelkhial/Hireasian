# Phase 11 pilot readiness

**Date:** 2026-12-02  
**Data source:** Compose PostgreSQL + offline match eval (not production traffic)  
**Audience:** founders, ops, engineering leads  

## Executive answer

**Can the platform support real external users?** **Partial.**

| Layer | Verdict | Evidence |
| --- | --- | --- |
| Product APIs (register, discover, apply, employer CRUD, verification queue) | **YES** for staged/concierge use | Phase 9–10 regression + ops-authenticated inventory/funnel/report endpoints |
| Production readiness for unsupervised public launch | **NO** | Empty `RESEND_API_KEY`, `OPENAI_API_KEY`, `POSTHOG_API_KEY`; zero verified employers; all candidates match test heuristics; no ATS hire path exercised |
| Staging / Compose demos | **YES** with caveats | Manual ops, no automated email, metrics labeled test-only |

Do **not** interpret passing unit/integration tests as pilot readiness. Tests prove regressions are caught in CI; they do **not** prove secrets, deliverability, verification staffing, or real two-sided liquidity.

---

## Measured Compose snapshot (2026-12-02)

| Domain | Count | Classification |
| --- | ---: | --- |
| Candidates (active) | 20 | **TEST** — all emails `@example.com` or test heuristics |
| Discoverable candidates | 0 | TEST |
| `resume_ready` / `draft` / missing | 13 / 2 / 4 | TEST |
| Sourced active jobs | 1614 | Staging inventory (not employer-owned) |
| Employer jobs `pending_review` | 1 | TEST (`Phase8 Co` path) |
| Employer jobs `published` | 0 | — |
| Verified organizations | 0 | — |
| Unverified orgs | 1 | TEST (`Phase8 Co`) |
| Employer users | 1 | TEST (`phase8_*@example.com`) |
| Application rows | 7 (6 `awaiting_approval`, 1 `applied`) | TEST |
| ATS rows | 0 | — |
| `marketplace_events` (historical pre–Phase 10 emitters) | 0 backfill | Period metrics mostly zero until new traffic |
| Bootstrap apply-url jobs | 3 | TEST (Nova / Harbor / Bamboo or `example.com` URLs) |

**Offline match eval (post–Phase 11 fixes):** `P@10 = 0.50`, `negatives_in_topk = 0` (was `0.40` / `3`). **Synthetic dataset only** — not production precision.

**Target (not achieved):** 10 real organizations in PK/GCC with verified publish path.

---

## Production blockers vs staging blockers

### Production blockers (must clear before open marketing or self-serve employer signup at scale)

| Blocker | Status | Impact |
| --- | --- | --- |
| Email delivery (`RESEND_API_KEY` empty) | **BLOCKED** | No password reset, verification notices, application confirmations, employer alerts |
| LLM features (`OPENAI_API_KEY` empty) | **BLOCKED** | Resume intelligence / assistant paths stub or fail; do not promise AI in pilot SLAs |
| Product analytics (`POSTHOG_API_KEY` empty) | **BLOCKED** | No authoritative client funnel; rely on `marketplace_events` + weekly report |
| Zero verified employer supply | **BLOCKED** for two-sided pilot | Candidates can browse **sourced** jobs only; no live employer-owned listings |
| No real candidates | **BLOCKED** for demand KPIs | 100% test heuristic emails |
| Native app store ship | **BLOCKED** in audit env | Expo web MVP only per `docs/qa/PRODUCTION_READINESS.md` |
| Payments / subscriptions | **NOT IMPLEMENTED** | Paywall not production-safe |

### Staging / concierge blockers (can run pilot with manual workarounds)

| Blocker | Workaround |
| --- | --- |
| Email BLOCKED | Manual email from ops mailbox; document in CRM |
| `pending_review` employer job | Ops verifies org, then employer publishes |
| Empty marketplace event history | New activity after Phase 10 emitters; label week as baseline |
| Ops token in Compose | Use for inventory/funnel/weekly report; **rotate before any shared host** |

---

## Missing credentials

| Variable | Required for | Compose (2026-12-02) |
| --- | --- | --- |
| `RESEND_API_KEY` | Transactional email | **Empty → BLOCKED** |
| `OPENAI_API_KEY` | LLM resume/career | **Empty → BLOCKED** |
| `POSTHOG_API_KEY` | Client analytics | **Empty → BLOCKED** |
| `HIREASIAN_OPS_TOKEN` | Ops routes (`X-Ops-Token`) | **Present** in Compose — treat as secret |
| JWT / webhook secrets | Auth | Dev defaults in docker — **must rotate** for shared/staging |

See `docs/EMAIL_INTEGRATION.md`, `docs/LIVE_AI_INTEGRATION.md`.

---

## Privacy and security risks

| Risk | Severity | Phase 11 state |
| --- | --- | --- |
| Employer JWT in `localStorage` (`ha_employer_token`) | Medium (XSS → session theft) | **Implemented** — httpOnly cookies **NOT IMPLEMENTED** (`docs/security/PHASE_9_SECURITY_REVIEW.md`) |
| Ops token default / leak | High | Fail-closed if unset in code; Compose has token — **do not commit or paste in tickets** |
| Test data mixed with future prod rows | Medium | No `quarantine` flag yet — follow `PILOT_DATA_HYGIENE.md` |
| Talent discoverability | Low today | 0 discoverable; policy requires explicit opt-in |
| Ranking fairness | Policy | No demographic features in match engine (design rule) |

External pilot with real PII: minimum **HTTPS**, unique JWT secret, rotated ops token, and support process for data subject requests (manual until legal docs ship).

---

## Support requirements

| Area | Need | Current capability |
| --- | --- | --- |
| Employer verification SLA | Named reviewer, &lt;5 business day target | API queue exists; **0 decisions** in baseline |
| Publish stuck in `pending_review` | Ops explains unverified gating | Documented in `EMPLOYER_VERIFICATION_OPERATIONS.md` |
| Candidate apply / assisted apply | Explain sourced vs employer-owned | 3 bootstrap jobs only for employer apply test |
| Email-dependent flows | Set expectations | **Manual** until Resend live |
| Incident P1 (auth bypass, leak) | On-call + revoke tokens | Runbook §6 in `PILOT_OPERATIONS_RUNBOOK.md` |

Staff at least: **1 ops verifier**, **1 support/contact** for concierge employers, **1 engineering** for ops token and weekly report spot checks.

---

## What “ready” means for Phase 11 pilot

| Gate | Minimum | Met? |
| --- | --- | --- |
| Concierge employer playbook | Written + CRM slots | Doc deliverable (this phase) |
| Weekly report API | `GET /api/v1/marketplace/reports/weekly` + ops auth | **YES** (code) |
| Match regression guard | Offline P@10 improved | **YES** (0.50 synthetic) |
| Verified employer + published job | ≥1 real org | **NO** |
| Email enabled | Deliverability test | **NO** |
| Non-test candidates | ≥1 with consent | **NO** |

**Go for concierge pilot (handful of orgs, no paid ads):** **CONDITIONAL** — after Resend key + verifier assigned.  
**Go for broad acquisition:** **NO**.

---

## Unit tests ≠ readiness

| Evidence type | What it proves | What it does **not** prove |
| --- | --- | --- |
| pytest / vitest green | Regressions unlikely on last build | Email deliverability, employer trust, hire outcomes |
| `test_weekly_report_ops` | Ops auth + report shape | Non-zero production funnel |
| `test_match_eval_dataset_size_and_metrics` | Synthetic P@K guard | Live candidate/job match quality |
| Persona smokes | Happy paths in Compose | Real user support load |

Treat CI green as **necessary, not sufficient**.

---

## Related docs

- `docs/operations/PILOT_DATA_HYGIENE.md`
- `docs/operations/EMPLOYER_ONBOARDING_PLAYBOOK.md`
- `docs/operations/CANDIDATE_ACQUISITION_PLAYBOOK.md`
- `docs/operations/WEEKLY_MARKETPLACE_REPORT.md`
- `docs/operations/PHASE_11_PILOT_RESULTS.md`
- `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`