# Master Product Completion Roadmap — HireAsian

**Date:** 2026-12-02  
**Basis:** Milestone 0 audit  
**Constraint:** No production deploy · no live applications · no real payments · no unauthorised email · no paid AI without approval  

## Principles

1. Audit → prioritise → implement one milestone → regression → human review.  
2. Preserve match-1.0, RI V2, RQ, JSRI, Tailor, CPI, Phase 21/22, ATS core.  
3. Additive changes only.  
4. Stop on P0 security/integrity failures.

## Milestone order (recommended)

| # | Milestone | Primary IDs | Goal | Depends on |
| --- | --- | --- | --- | --- |
| **0** | Platform audit | — | **DONE** — this doc set | — |
| **1** | Candidate experience completion | M0-R004*, R010–R016, R005 | **Lab pass 2026-12-02** — honesty + journey hardening; UAT residual M0-R010/R016 | Review of M0 · **human review of M1** |
| **2** | Interview Intelligence (Step 8) | M0-R020–R022 | **Lab pass 2026-12-02** — `ii-1.0.0` text mock; voice deferred M0-R022 | M1 |
| **3** | Matching & discovery quality | M0-R030–R033 | **Lab pass 2026-12-02** — rank-2.0 shadow; match-1.0 frozen | match-1.0 frozen |
| **4** | Global ingestion & supply | M0-R032, R031 | **Lab pass 2026-12-02** — freshness-summary + ops contracts | Ops capacity |
| **5** | Autonomous apply & ATS | M0-R005, R040–R042 | **Lab pass 2026-12-02** — sandbox_ats + campaigns UI | Legal/partner |
| **6** | Employer platform | M0-R050–R053 | **Lab pass 2026-12-02** — messages UI, analytics card, optional Playwright | M1 honesty |
| **7** | Communications | M0-R060–R061 | **Lab pass 2026-12-02** — email tests, push stub, nudge≠email | ESP |
| **8** | Payments | M0-R004, R062 | **Lab pass 2026-12-02** — `billing_source`, store webhook stub, vitest | Store accounts |
| **9** | UX / mobile-web completion | M0-R070, R012 | **Lab pass 2026-12-02** — activation banner, onboarding cue | Devices |
| **10** | Security & privacy | RB-01, retention/export | **Lab pass 2026-12-02** — ready probe, config_lint, export | — |
| **11** | Performance & reliability | SLOs, N+1, worker health | **Lab pass 2026-12-02** — heartbeat + outbox stats doc | Compose baselines |
| **12** | Analytics & marketplace measurement | Funnels | **Lab pass 2026-12-02** — scrub test + funnel smoke | — |
| **13** | Independent QA & release readiness | All P0 | **Lab pass 2026-12-02** — `run_milestone_regression.sh`; **still NOT PROD READY** | All critical paths |

\*M0-R004 in Milestone 1 means **honesty** (disable misleading paid CTAs in prod-flagged builds) even if full IAP waits for Milestone 8.

## Reorder rules

- If Interview Intelligence is the commercial priority, **Milestone 2 may start after a thin M1 honesty pass** (paywall + Applied claims), with human approval.  
- If a P0 security issue is found mid-milestone, **stop** and fix before continuing features.  
- Marketplace liquidity (M4) may parallel M3 if staffing allows — keep match-1.0 untouched.

## Per-milestone exit checklist

1. Update `MASTER_INCOMPLETE_WORK_REGISTER.md`  
2. Run relevant regression (RI/JSRI/Tailor/CPI/match/Phase 21–22 as applicable)  
3. Write milestone test report under `docs/operations/`  
4. Record blocked/deferred items  
5. **Human review gate** before next major milestone  

## Immediate ask (human review gate)

Approve:

1. Acceptance of **Milestones 1–13 lab passes** under `docs/operations/MILESTONE_*` and `MILESTONE_13_QA_SIGNOFF.md`, **or** corrections.  
2. Remaining **production** blockers (IAP, ESP, push, secrets/ops, remote CI) — still **NOT PRODUCTION READY**.  
3. Any paid AI / payment provider / ESP decisions before live work.

**Program constraint unchanged: no production deploy from this lab completion.**
