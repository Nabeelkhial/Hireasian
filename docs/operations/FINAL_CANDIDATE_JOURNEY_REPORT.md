# Final Candidate Journey Report

**Date:** 2026-12-04  
**Evidence:** `final-completion/candidate_api_journey.json` + `.log`  
**API:** `http://127.0.0.1:8000`  
**Script:** `scripts/final_candidate_api_journey.py`  
**Native UI:** BLOCKED (see `FINAL_DEVICE_TEST_REPORT.md`)

---

## Journey matrix (API — executed)

| Step | Result | Notes |
| --- | --- | --- |
| Health | **PASS** | status ok |
| Register | **PASS** | |
| Bad login | **PASS** | 401 |
| Login | **PASS** | |
| Resume upload (multi-page PDF binary) | **PASS** | `13_multipage_kenji_eng.pdf` |
| Confirm facts | **PASS** | 13 facts |
| Resume ready | **PASS** | `resume_ready: true` |
| RI v2 analyze + `muted_items` key | **PASS** | |
| Jobs list / detail | **PASS** | |
| Match-1.0 | **PASS** | `algorithm_version: match-1.0` |
| Swipe interested → Saved | **PASS** | |
| Tailor draft (`resume-versions`) | **PASS** | |
| Application create | **PASS** | **402** Subscribe — honest meter |
| Entitlements price string | **PASS** | `Price from App Store` |

**Overall API journey:** **PASS**

---

## Unit / static gates

| Gate | Result |
| --- | --- |
| Mobile Vitest | **PASS** 124 tests |
| Mobile typecheck | **PASS** |
| Theme audit (no light-locked route hex) | **PASS** |
| Parser binaries + generalization 11/11 | **PASS** |
| Match freeze / fairness | **PASS** |

---

## Route inventory

Canonical list: `apps/mobile/lib/navigation/mobile-routes.ts` (candidate-only; employer prefixes forbidden).  
App identifiers scaffolded: `com.hireasian.candidate` (`app.json` + `eas.json`).

---

## Not claimed

- Maestro / emulator / Simulator UI walkthrough
- OAuth success
- Live StoreKit / Play purchase
- Remote push delivery
- VoiceOver / TalkBack

---

## Personas

| Persona | API/lab handling | UI device |
| --- | --- | --- |
| Graduate | Parser corpus + fixtures | NOT TESTED native |
| Senior PM | Sprint 2 Mei-Lin + Nabeel remediation | NOT TESTED native |
| Technical / international | Kenji multi-page PDF journey | NOT TESTED native |
