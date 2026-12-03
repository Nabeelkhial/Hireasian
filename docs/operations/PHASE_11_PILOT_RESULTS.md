# Phase 11 pilot results

**Date:** 2026-12-02  
**Status:** **Pre-pilot** — documentation and measured staging baseline; **not** staffed with real PK/GCC orgs or real candidates yet.

---

## Activity classification

| Class | Description | Measured activity |
| --- | --- | --- |
| **Actual production** | Public prod DB, real users, live keys | **None** reported |
| **Staging / Compose** | Docker Compose DB, ops token present | Counts in tables below |
| **Test** | `@example.com`, Phase8 fixtures | 20/20 candidates; 1 test org |
| **Proposed targets** | Planning goals | 10 real PK/GCC orgs — **not achieved** |
| **Verified outcomes (engineering)** | Offline eval / CI | Match P@10 0.50 (synthetic) |

---

## Eight pilot review questions

| # | Question | Answer | Evidence |
| ---: | --- | --- | --- |
| 1 | Do product APIs support a concierge pilot without code changes? | **YES** | Auth, jobs, applications, employer verification queue, weekly report |
| 2 | Is there verified employer supply for a two-sided pilot? | **NO** | 0 verified orgs; 0 published employer jobs |
| 3 | Is there real candidate demand (non-test)? | **NO** | 0 non-test heuristic candidates |
| 4 | Are marketplace funnel metrics trustworthy for leadership this week? | **PARTIAL** | Weekly report is honest (zeros/UNKNOWN); legacy tables show 7 TEST applications |
| 5 | Are transactional communications production-ready? | **NO** | `RESEND_API_KEY` empty → **BLOCKED** |
| 6 | Are LLM-dependent features production-ready? | **NO** | `OPENAI_API_KEY` empty → **BLOCKED** |
| 7 | Is client/product analytics production-ready? | **NO** | `POSTHOG_API_KEY` empty → **BLOCKED** |
| 8 | Should we fund paid candidate acquisition now? | **NO** | No verified jobs, email blocked, demand test-only |

**Summary:** Mostly **UNKNOWN** (retention, event funnel) or **NO** (real external two-sided activity). **YES** only for API surface and offline match regression.

---

## Staging measurements (Compose 2026-12-02)

| Item | Value |
| --- | ---: |
| Candidates (all test) | 20 |
| Discoverable | 0 |
| Resume ready / draft / missing | 13 / 2 / 4 |
| Sourced active jobs | 1614 |
| Employer jobs pending_review | 1 |
| Employer jobs published | 0 |
| Verified orgs | 0 |
| Unverified test org | 1 (Phase8 Co) |
| Applications | 7 (6 awaiting_approval, 1 applied) |
| ATS rows | 0 |
| marketplace_events (pre–Phase 10 history) | No backfill |
| Bootstrap jobs | 3 |

**Match eval (synthetic, post–Phase 11 fixes):** P@10 = **0.50**, negatives_in_topk = **0** (was 0.40 / 3).

---

## Three biggest bottlenecks (evidence-based)

### 1. Zero verified employer supply

- 0 verified organizations; employer publish path blocked for live marketplace positioning.
- 1614 sourced jobs ≠ employer-owned supply — candidates cannot complete “apply to verified employer” as primary pilot story.
- 1 job stuck in `pending_review` on unverified test org.

### 2. Communications BLOCKED (email)

- `RESEND_API_KEY` empty.
- No reliable verification notices, application confirmations, or password recovery for external users.
- Concierge ops must use external email manually — does not scale.

### 3. Demand side is test-only; no real acquisition

- 20/20 candidates match test heuristics; 0 discoverable.
- `acquisition_source` is available on register but unused by real campaigns.
- Paid or organic growth spend would measure funnel noise, not product-market fit.

**Secondary:** PostHog and OpenAI empty — analytics and AI polish blocked (not primary for first 10 orgs, but blocks “full product” narrative).

---

## Recommended next phase (evidence-based)

**Phase 12 priority order:**

1. **Staff concierge employer onboarding** — assign verifier; fill CRM slots; target first **verified + published** job from a real PK/GCC org (not Phase8).
2. **Enable email** — provision `RESEND_API_KEY`, send test messages, document support macros.
3. **Then** controlled candidate acquisition (organic + `acquisition_source`) against verified jobs only — **no** broad paid spend until steps 1–2 complete.

**Defer:** PostHog until weekly ops report is routine; LLM until resume path promises are in scope; marketplace event backfill unless analytics requires historical funnel.

---

## What we will not claim

| Claim | Allowed? |
| --- | --- |
| “10 employer partners live” | **NO** — target only |
| “1600+ employer jobs” | **NO** — sourced ingestion |
| “65% profile completion” | Only as **TEST** cohort (13/20) |
| “Improved match quality in production” | **NO** — synthetic P@10 only |
| “Retention X%” | **NO** — UNKNOWN |

---

## Pilot success criteria (for Phase 12 review)

| Criterion | Minimum |
| --- | --- |
| Verified orgs | ≥1 **PILOT_REAL** |
| Published employer jobs | ≥1 |
| Real candidates | ≥10 with `acquisition_source` |
| Event funnel | Non-zero `application_submitted` on employer-owned job |
| Email | Deliverability test passed |
| Weekly report | 4 consecutive weeks filed with TEST/REAL labels |

---

## Related docs

- `docs/operations/PHASE_11_PILOT_READINESS.md`
- `docs/operations/EMPLOYER_ONBOARDING_PLAYBOOK.md`
- `docs/operations/CANDIDATE_ACQUISITION_PLAYBOOK.md`
- `docs/operations/WEEKLY_MARKETPLACE_REPORT.md`
- `docs/operations/PILOT_DATA_HYGIENE.md`