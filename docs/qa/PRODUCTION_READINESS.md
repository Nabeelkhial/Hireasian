# Production Readiness Assessment

**Date:** 2026-12-02 (post M0–13 lab + production-readiness track docs; still **NOT PRODUCTION READY**)  
**Product:** HireAsian candidate experience (API + Expo + marketing web)  
**Companion reports:** `FINAL_REGRESSION_REPORT.md`, `docs/operations/PRODUCTION_READINESS_TRACK.md`

## Executive summary

| Metric | Value |
| --- | --- |
| pytest | **M13 regression pack** — run `./scripts/run_milestone_regression.sh` |
| vitest | **18 passed** |
| Live API audit | **38 PASS / 6 NOT IMPLEMENTED / 0 FAIL** |
| Persona smoke | **5/5** |
| RESUME-08 (live Docker) | **PASS** |
| SEC-03 (live Docker) | **PASS** |
| MOB-01 blank Expo shell | **RESOLVED** (workflows verified on Expo web) |
| Native iOS / Android | **BLOCKED** (no Xcode/adb in environment) |
| P0 bugs | **0** |
| Open P1 product/tooling gaps | Native ship unverified; monetization/auth-recovery missing |

## Feature assessment

| Module | Impl | Coverage | Status | Prod readiness |
| --- | --- | --- | --- | --- |
| Auth register/login/session | Yes | High | PASS API + Expo session | Partial (reset/verify APIs exist; email **blocked** without ESP) |
| Onboarding UI | Yes | Medium | Steps 1–3 verified; full finish fragile in automation | Partial |
| Resume upload/parse | Yes | High | RESUME-08 fixed + live | MVP OK |
| Discover / swipe UI | Yes | High | Authed deck + Interested → Saved | MVP OK (Expo web) |
| Matching / fit | Yes | Medium | Scores + factors live | MVP OK |
| Apply prepare + gates | Yes | High | API + Applications “Ready to submit” | Assisted MVP OK |
| Application tracker | Yes | Medium | Empty + draft states on Expo | MVP OK |
| AI career assistant | Deterministic + optional LLM | Medium | Career chat + CPI + mock interview (text) | Partial (no paid AI in lab) |
| Notifications delivery | In-app + prefs | Medium | Inbox + push-token stub | **Not ready** (no ESP/push) |
| Subscriptions / payments | QA entitlements + honesty | Medium | Prod gate + billing_source | **Not ready** (no IAP) |
| Marketing web | Yes | High | PASS | Ready as marketing |
| Native mobile binaries | Expo config only | None | iOS/Android **BLOCKED** | **Not ready to ship stores** |

## Critical findings

### Closed this cycle
1. **RESUME-08** — Markdown `###` roles + month-year dates; live Sofía → ready.  
2. **SEC-03** — HTML/script in names rejected (422).  
3. **PYTEST-01** — Typesense isolated in jobs unit tests.  
4. **MOB-01 blank page** — Root cause cold-start/index redirect; Expo web candidate tabs verified with evidence.

### Still open (block real production)
1. **RevenueCat / real payments** — store receipt validation NOT IMPLEMENTED.  
2. **Transactional email delivery** — APIs exist; `RESEND_API_KEY` unset → blocked (use `HIREASIAN_EMAIL_SINK=log` for audit).  
3. **Native iOS/Android verification** — BLOCKED in this environment.  
4. **Push notifications** — prefs + token stub only.  
5. **Remote CI green on `main`** — workflow expanded; remote badge unproven (RB-03).  
6. **Staging secrets / backups / on-call** — checklist only (RB-01).

## UX assessment

| Area | Assessment |
| --- | --- |
| Onboarding | Usable on Expo web; automation of full 12-step finish is fragile |
| Resume | Confirm gate clear; parser fixed for markdown experience headings |
| Discover | Deck + button twins work; saved list updates after Interested |
| Apply / tracker | Honesty gates intact; assisted submit still not a real ATS |
| Mobile usability | Established on **Expo web**; unknown on device builds |

## Final verdict

# NOT PRODUCTION READY

### Why
Critical **code** defects from the prior QA audit are fixed and regression-green on the rebuilt Docker API and Expo web.  
However production for real candidates still requires:

- Store billing (RevenueCat),  
- Account recovery / email verification,  
- Verified **native** iOS/Android builds,  
- Non-stub notifications (and career AI if marketed).

Do **not** treat Expo web smoke as App Store readiness.

### Closest honest interim label
**READY FOR CLOSED INTERNAL BETA (Expo web + Docker API)** — with synthetic users only, QA plan toggles, and no real payments or employer submissions.

### What would move to “READY WITH MINOR FIXES”
1. Operator-run native smoke (iOS Simulator + Android emulator) with screenshots.  
2. RevenueCat sandbox wired + entitlement from receipts.  
3. Password reset + email verification.  
4. Stabilize full onboarding finish path under automation (optional).
