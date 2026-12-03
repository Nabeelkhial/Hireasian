# Final Regression Report

**Date:** 2026-12-02  
**Stack under test:** Docker API `:8000` (rebuilt), Expo web `:8081`, Next marketing `:3000`  
**Evidence:** `docs/qa/evidence/final_regression/` + `docs/qa/evidence/remediation/post_rebuild_verification.json`

---

## 1. MOB-01 — Blank Expo page (P1)

### Diagnosis
| Finding | Detail |
| --- | --- |
| Metro | Healthy (`packager-status:running`, entry bundle HTTP 200) |
| Blank symptom | Cold load of `/` could paint empty paper / bare `index` before fonts+session hydrate and `<Redirect>` completed |
| Not a dead bundler | Direct `/welcome` and post-hydrate routes rendered real UI |

### Fix already in tree
- `unstable_settings.initialRouteName = "welcome"`
- Index: `router.replace("/welcome")` + paper shell; `headerShown: false`

### Candidate UI workflows verified (Expo web)

| Workflow | Result | Evidence |
| --- | --- | --- |
| Welcome hero + Get started | **PASS** | `mob01-welcome-fixed.png` |
| `/` → `/welcome` after hydrate | **PASS** | CDP href + text |
| Onboarding step 1 (basics) | **PASS** | Form fill + Continue |
| Onboarding step 2 (resume path) | **PASS** | Template choice |
| Onboarding step 3 (goals) | **PASS** | Screenshot / CDP |
| Discover (authed) job deck | **PASS** | Cards, fit scores, Pass/Interested |
| Swipe / Interested control | **PASS** | aria `Interested`; Saved grew |
| Saved jobs | **PASS** | “All 2” with Harbor Labs + Nova Fintech |
| Applications tracker | **PASS** | Empty state; then “Ready to submit · 1” after prepare |
| Profile | **PASS** | Casey Expo, Yearly, Master resume ready |
| AI Career | **PASS UI / NOT IMPLEMENTED chat** | Stub prompts + Plus CTA |
| Full 12-step finish without SPA interruption | **PARTIAL** | Hard `browser_navigate` wiped Zustand; finish fragile under automation |
| Apply preview deep-link UI | **PARTIAL** | Package created via API; preview route not fully screenshot-confirmed this pass |

### Native iOS / Android
| Platform | Result |
| --- | --- |
| iOS Simulator | **BLOCKED** — no Xcode / `simctl` unavailable |
| Android | **BLOCKED** — no `adb`; no `android/` / `ios/` native projects (Expo managed web only here) |

### MOB-01 status
**Blank-page defect: RESOLVED** on Expo web with workflow evidence above.  
**Not claimed:** native device parity or flawless automated 12-step registration.

---

## 2. Automated suites

| Suite | Result |
| --- | --- |
| Full pytest (`services/api`) | **50 passed** |
| Resume + SEC focused pytest | **11 passed** (`test_resume_parse_markdown` + `test_profile_sanitize`) |
| Vitest (`apps/mobile`) | **18 passed** |
| Live API audit (`qa_live_api_audit.py`) | **38 PASS / 6 NOT IMPLEMENTED / 0 FAIL** |
| Persona smoke (5) | **5/5 PASS** (Sofía now **12 facts** on live Docker after rebuild) |
| Post-rebuild RESUME-08 / SEC-03 | **PASS** (`post_rebuild_verification.json`) |

---

## 3. Reassessment of six NOT IMPLEMENTED items

| ID | Feature | Code reality | Reassessment |
| --- | --- | --- | --- |
| AUTH-08 | Password reset | No `/auth/forgot` or reset routes | **Still NOT IMPLEMENTED** — launch gap |
| AUTH-09 | Email verification | No verify endpoints | **Still NOT IMPLEMENTED** — launch gap |
| DISC-03 | Job filters beyond `q` | Only `q` query; no salary/remote filters API | **Still NOT IMPLEMENTED** (MVP may ship without) |
| PAY-02 | RevenueCat / store payments | Mentions only; `POST /entitlements/plan` is QA toggle | **Still NOT IMPLEMENTED** — monetization blocked for real stores |
| AI-01 | AI career chat | Career tab stub: “coming with HireAsian Plus — no AI chat yet” | **Still NOT IMPLEMENTED** — UI present, no API |
| NOTIF-01 | Push / email delivery | Permission + sample inbox UI; no Expo Push / mailer | **Still NOT IMPLEMENTED** |

None of these six flipped to PASS. They remain honest product gaps, not test failures.

---

## 4. Unresolved issues

1. **Native iOS/Android builds not exercised** (tooling absent) — critical if App Store ship is the gate.  
2. **Six NOT IMPLEMENTED features** above — especially RevenueCat + auth recovery for real candidates.  
3. **Expo automation friction** — RN-web Pressables often ignore synthetic clicks; full onboarding finish needs careful SPA-only navigation.  
4. **Discover copy quirk** — authed ready resume still showed “Full reasons unlock after profile parse” on a card (UX inconsistency; non-blocking).  
5. Agent **cannot** drive Docker CLI (sock denied) — rebuild remains operator-run.

---

## 5. Verdict linkage

See updated `docs/qa/PRODUCTION_READINESS.md`.

**Regression gate for prior P1/P2 defects:** cleared on rebuilt Docker + Expo web.  
**Production readiness for real candidates:** still **NOT PRODUCTION READY** while store billing, password reset, email verification, and native build verification remain open/blocked.
