# Master Incomplete Work Register — HireAsian

**Date:** 2026-12-02 · **Milestones 0–13 lab passes** (see `docs/operations/MASTER_LAB_COMPLETION_SUMMARY.md`)  
**Supersedes priority ordering in** `HIREASIAN_REMAINING_WORK_REGISTER.md` **where Step 6.5/7 closed gaps.**  
**Does not delete historical IDs** — maps them forward.  
**Verdict:** Lab program complete · **NOT PRODUCTION READY**.

Severity: **P0** release/security/integrity · **P1** core journeys · **P2** marketplace liquidity · **P3** advanced AI · **P4** polish  

## Closed / reduced since prior register

| Prior ID | Status | Evidence |
| --- | --- | --- |
| Job-specific resume tailoring | **Closed (lab)** | Step 6.5 — `tailor-1.0.0`, Compose smoke |
| Career Potential | **Closed (lab)** | Step 7 — `cp-2.0.0`, 134 eval cases |
| G004 Autonomous mobile UX | **Reduced** | Phase 22 screens |
| “No RI/JSRI” | **Closed** | Steps 3–6 |
| M0-R004 (honesty slice) | **Reduced (lab)** | QA entitlements gated; paywall Restore + lab labels — full IAP → Milestone 8 |
| M0-R005 | **Closed (lab)** | Bearer required for autonomous enqueue; regression test |
| M0-R011–R015 | **Closed (lab)** | Milestone 1 — see `docs/operations/MILESTONE_1_TEST_REPORT.md` |
| M0-R016 | **Reduced (lab)** | Profile activation banner (M9) |
| M0-R020–R021 | **Closed (lab)** | Milestone 2 — `ii-1.0.0` text mock |
| M0-R030 | **Reduced (lab)** | rank-2.0 shadow (M3); match-1.0 frozen |
| M0-R031 | **Reduced (lab)** | freshness-summary (M4) |
| M0-R040–R042 | **Reduced (lab)** | sandbox_ats + campaigns (M5) |
| M0-R050–R053 | **Reduced (lab)** | Employer messages + analytics (M6) |
| M0-R060–R062 | **Reduced (lab)** | Email/push/billing stubs (M7–M8) — not live delivery |

---

## P0 — Must resolve before any production claim

| ID | Item | Existing | Missing | Deps | Acceptance | Blocks prod? |
| --- | --- | --- | --- | --- | --- | --- |
| M0-R001 | Production secrets, monitoring, backups, incident owner | Compose lab | APM, rotation, runbooks | Ops | Staging checklist green | **Yes** |
| M0-R002 | Applied status integrity (email confirm) | Webhook stub + confirm nudge | ESP + idempotent binding | Resend/domain | Forged webhook rejected; confirm works | **Yes** for Applied claims |
| M0-R003 | Remote CI green on `main` | `ci.yml` | Proven Actions run | GitHub | Badge green | **Yes** for release claims |
| M0-R004 | Honest monetisation | QA gate + honest paywall (lab) | Store IAP/Stripe receipts | Stores | Real purchase or browse-only in store builds | **Yes** if claiming Plus |
| M0-R005 | Autonomous enqueue auth consistency | **Done (lab)** Bearer + test | Prod monitoring | Auth | No device-id-only enqueue | Residual ops |

---

## P1 — Candidate experience completion (Milestone 1)

| ID | Item | Existing | Missing | Notes |
| --- | --- | --- | --- | --- |
| M0-R010 | End-to-end candidate journey hardening | Screens + APIs + M1 honesty | Browser UAT pack: register→resume→discover→apply→track | Includes JSRI/tailor/CPI |
| M0-R011 | Notification preferences + honest channels | **Done (lab)** email/push prefs + copy | ESP/push delivery | Preferences only |
| M0-R012 | Settings dead controls | **Done (lab)** persist prefs + share resume | Native export share sheet | Was R041 |
| M0-R013 | Match explainer on job detail | **Done (lab)** labelled match-1.0 on job detail | Native UAT screenshot pack | Was R011 |
| M0-R014 | Salary-unknown / filter honesty | **Done (lab)** filter note + salary assessment | — | Was R013 |
| M0-R015 | Application confirmation nudges | **Done (lab)** 7-day in-app + Applications banner | Email nudge when ESP live | Was R016 |
| M0-R016 | Onboarding/profile completeness UX | **Reduced (lab)** | Activation banner + onboarding cue (M9) | Full UAT residual |

---

## P1 — Interview Intelligence (Milestone 2 / Step 8)

| ID | Item | Existing | Missing |
| --- | --- | --- | --- |
| M0-R020 | Interview Intelligence product | Interview schedule APIs; chat prompts | Prep engine, mock text sessions, eval, mobile screens |
| M0-R021 | Grounded STAR coaching | — | No invented experience |
| M0-R022 | Voice/video mock | — | Architecture + cost assessment only until approved |

---

## P2 — Matching, inventory, ingestion (Milestones 3–4)

| ID | Item | Existing | Missing |
| --- | --- | --- | --- |
| M0-R030 | Separately versioned ranking improvements | match-1.0 frozen | Additive ranker; never silent match-1.0 change |
| M0-R031 | Job quality ops (dupes, stale, freshness) | Dedupe/enrichment | Health dashboard + SLOs |
| M0-R032 | Global supply expansion | Adapters GH/Lever/Ashby/SR/RemoteOK | Board registration, geo quality, lawful collection only |
| M0-R033 | Larger labelled match eval | Offline eval | Precision@K / fairness pack |

---

## P2 — Autonomous apply & ATS (Milestone 5)

| ID | Item | Existing | Missing |
| --- | --- | --- | --- |
| M0-R040 | Partner ATS sandbox submit (one board) | Adapters + consent | Credential vault + authorised sandbox | Was R022 |
| M0-R041 | Campaign UX polish | Campaign API | Candidate controls clarity in mobile |
| M0-R042 | Submission evidence honesty | Attempt model | Never claim submitted without proof |

---

## P2 — Employer completion (Milestone 6)

| ID | Item | Existing | Missing |
| --- | --- | --- | --- |
| M0-R050 | Employer Playwright smoke in CI | Optional local Playwright | CI gate + login→publish flow |
| M0-R051 | Messaging (EmpMessages) | **Reduced (lab)** `/employer/messages` | Two-way chat UX |
| M0-R052 | Employer analytics reliability | **Reduced (lab)** dashboard card | Event pipeline hardening |
| M0-R053 | Verified org / employer-owned jobs | Verification apps | Ops process + inventory |

---

## P3 — Communications, payments, AI (Milestones 7–8)

| ID | Item | Missing |
| --- | --- | --- |
| M0-R060 | Transactional email production path | Domain, templates, delivery proof |
| M0-R061 | Push notifications | Expo push + APNs/FCM |
| M0-R062 | Real payments | RevenueCat/Stripe with server entitlements |
| M0-R063 | Budgeted live assistant | Provider approval + budgets | Was R030 |
| M0-R064 | Cover letter approve/edit | Structured approval | Was R032 |

---

## P4 — Polish / deferred

| ID | Item | Notes |
| --- | --- | --- |
| M0-R070 | Native iOS/Android UAT | Blocked without device tooling — Phase 18 |
| M0-R071 | ESCO/O*NET taxonomy import | Legal blocked |
| M0-R072 | Agent marketplace UI | Design later — do not build |
| M0-R073 | Chrome autofill extension | Prefer deepen assisted/autonomous first |
| M0-R074 | DOCX export | Upload-only today |
| M0-R075 | Temporal default-on | Optional profile; not required for MVP |

---

## Recommended next (pending approval)

**Lab milestones 0–13 are complete.** Next is the **production readiness track** (M0-R001–R004, ESP, IAP, remote CI) — not more feature work that would over-claim readiness.

Do **not** claim production readiness. Do **not** build agent marketplace UI (M0-R072).
