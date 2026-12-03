# Resume Intelligence V2 — Step 5.5 QA & hardening

**Date:** 2026-12-02  
**Mode:** Independent QA first, minimal fixes  
**Production:** strictly prohibited · **Paid AI:** none  
**Scope:** Step 5 mobile `/resume/intelligence` + local Compose API  

---

## Status legend

| Label | Meaning |
| --- | --- |
| **IMPLEMENTED** | Code present in repo |
| **TESTED IN BROWSER** | Verified on Expo web via Cursor browser + CDP |
| **TESTED ON DEVICE** | iOS Simulator / Android emulator / physical device |
| **TESTED AGAINST LOCAL API** | Live HTTP to Compose API on `:8000` |
| **NOT TESTED** | Not exercised in this step |
| **BLOCKED** | Could not run (missing tooling / environment) |
| **DEFERRED** | Intentionally left for later native / ops work |

---

## 1. Environments available

| Environment | Status |
| --- | --- |
| Expo web (`http://127.0.0.1:8081`) | **Available** — running during QA |
| Compose API (`http://127.0.0.1:8000`) | **Available** — healthy; Postgres + Redis + Typesense |
| Cursor IDE browser + CDP device emulation | **Available** — primary QA surface |
| iOS Simulator | **BLOCKED** — `xcrun simctl` missing (CLT only; no Xcode Simulator) |
| Android emulator / `adb` | **BLOCKED** — `adb` not installed |
| Physical device | **NOT TESTED** — not connected for this session |

No large SDKs were installed.

### Test candidate (local only)

- Email: `ri55b-a7ae16e9@example.com`
- Session injected via `sessionStorage` / `localStorage` for Expo web auth
- Resume facts: role + FastAPI/Python experience + skills + summary (ready)

---

## 2. Browser / API evidence

### Journey results

| Step | Result | Classification |
| --- | --- | --- |
| 1. Open candidate Profile | Profile loads; “Resume insights” row present | **TESTED IN BROWSER** |
| 2. Navigate to Resumes | `/resume` shows Master resume + Resume insights card + jade CTA | **TESTED IN BROWSER** |
| 3. Open Resume Intelligence | `/resume/intelligence` via Profile and Resume manager | **TESTED IN BROWSER** |
| 4. Load existing analysis | Score **64 / 100**, dimensions, recommendations, skill groups | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| 5. Trigger analysis refresh | `POST …/analyze`; buttons disable while in flight | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| 6. View Resume Quality | Hero shows score, non-hireability copy, `rq-2.0.0 · ri-v2.1.2` | **TESTED IN BROWSER** |
| 7. Dimension explanations | Completeness, specificity, evidence, chronology, etc. | **TESTED IN BROWSER** |
| 8–9. Skill groups + evidence | Demonstrated (FastAPI, Python), claimed (APIs), rejected (Ziglang); quotes visible | **TESTED IN BROWSER** |
| 10. Confirm a skill | Confirm APIs → API `skill_reviews.ha_skill_apis=confirm` | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| 11. Reject a skill | Ziglang remains **Rejected by you** across reloads | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| 12–14. Navigate away / return | Reviews persist; confirmed APIs show “Confirmed by you”, not review queue | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| 15–18. Edit facts → return → fresh analysis | `PUT /resumes/facts` → new `snapshot_id` / facts hash; UI “Last analysed” updates; reviews retained | **TESTED AGAINST LOCAL API** · **TESTED IN BROWSER** (reload after edit) |

### Screenshots

Stored under `docs/operations/screenshots/step5_5/`:

| File | Content |
| --- | --- |
| `00_intelligence_390_before_confirm_fix.png` | Insights @390 before confirm-queue fix |
| `01_intelligence_390_quality.png` | Quality hero @390 after fix |
| `02_intelligence_320.png` | Viewport 320 |
| `03_intelligence_375.png` | Viewport 375 |
| `04_intelligence_430.png` | Viewport 430 |
| `05_intelligence_768_tablet.png` | Viewport 768 |
| `06_resume_manager_entry.png` | `/resume` entry points |
| `07_profile_entry.png` | Profile → Resume insights |
| `08_intelligence_after_facts_edit.png` | Insights after facts mutation |

### API interaction results

| Call | Observed |
| --- | --- |
| `GET /api/v1/health` | 200 |
| `GET /api/v1/me/resume-intelligence/v2` | 200 · `engine_version=ri-v2.1.2` · score 64 |
| `POST …/v2/analyze` | Idempotent reuse when fingerprints match |
| `POST …/v2/skills/review` | Confirm/reject persisted in `skill_reviews` |
| `PUT /api/v1/resumes/facts` | 200 · new facts fingerprint → new snapshot |

Engine after Step 5.5 hardening: **`ri-v2.1.2`** (invalidates snapshots that still flagged confirmed skills as needing review).

---

## 3. Viewport coverage

| Width | Overflow X | Score visible | Touch targets ≥44 (Back / Refresh / Edit) | Notes |
| --- | --- | --- | --- | --- |
| 320 | No | Yes | Yes | **TESTED IN BROWSER** |
| 375 | No | Yes | Yes | **TESTED IN BROWSER** |
| 390 (design frame) | No | Yes | Yes | **TESTED IN BROWSER** |
| 430 | No | Yes | Yes | **TESTED IN BROWSER** |
| 768 (tablet) | No | Yes | Yes | **TESTED IN BROWSER** — Expo web still phone-column layout |

Checked: recommendation readability, skill group spacing, scroll in nested ScrollView, footer not covering last content (paddingBottom 160), long evidence quotes wrap.

**NOT TESTED:** real device safe-area notches, hardware keyboard overlap.

---

## 4. State & failure testing

| Scenario | Result | Classification |
| --- | --- | --- |
| Analysis succeeds | Score + groups render | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| Analysis loading | Spinner / disabled Refresh during request | **TESTED IN BROWSER** |
| Skill review succeeds | Confirm/reject update groups | **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| Snapshot after facts edit | New snapshot; prior reviews kept | **TESTED AGAINST LOCAL API** · **TESTED IN BROWSER** |
| Failed refresh preserves prior | Client keeps previous `analysis` on catch | **IMPLEMENTED** · unit-covered path · **NOT TESTED** forced network fail in browser this pass |
| Repeated taps / dual review | `inFlight` + `reviewBusy` disable actions | **IMPLEMENTED** · briefly observed disabled Confirm/Reject during request |
| Null score ≠ 0 | `formatScoreLabel` → “Not scored yet” / insufficient copy | **IMPLEMENTED** · unit tested · sparse-resume UI **NOT TESTED** this session |
| No resume / insufficient facts | Empty/insufficient states | **IMPLEMENTED** · **NOT TESTED** with dedicated sparse candidate this session |
| Network unavailable | `userFacingRiError` → “Network issue…” | **TESTED IN BROWSER** (transient after reload before session re-inject) |
| Auth expired | “Sign in again…” | **IMPLEMENTED** · **NOT TESTED** forced 401 |
| Analysis fail 5xx | Soft message; prior snapshot kept | **IMPLEMENTED** · **NOT TESTED** forced 500 |
| Internal stack traces in UI | Not observed | **TESTED IN BROWSER** |

---

## 5. Accessibility & usability

| Check | Finding | Classification |
| --- | --- | --- |
| Accessible button names | `Confirm APIs`, `Reject APIs`, `Back`, `Refresh analysis`, Profile/Resume CTAs | **TESTED IN BROWSER** |
| Touch targets | Back 44×44; Confirm/Reject 44h; Refresh 56h | **TESTED IN BROWSER** |
| Colour-independent status | Group titles: Demonstrated / Claimed / Rejected / Confirmed by you | **TESTED IN BROWSER** |
| Encouraging copy | “not how hireable you are” / “not your worth” | **TESTED IN BROWSER** |
| Text contrast / font scaling | Visual check OK at default; dynamic type **NOT TESTED** on device | Partial |
| Screen reader full pass | **NOT TESTED** (VoiceOver/TalkBack require device) | **DEFERRED** |
| Focus order (web) | Tab order not exhaustively audited | **DEFERRED** |

---

## 6. Device testing

| Platform | Status |
| --- | --- |
| iOS Simulator | **BLOCKED** — `simctl` unavailable |
| Android emulator | **BLOCKED** — `adb` not found |
| Physical device | **NOT TESTED** |

### Remaining native QA requirements (**DEFERRED**)

1. Install Xcode (or full Simulator runtime) and/or Android Studio + emulator.  
2. Run Expo on simulator/device against local API (`EXPO_PUBLIC_API_URL`).  
3. Retest confirm/reject, scroll + safe areas, keyboard over “Edit resume facts”, reduced motion.  
4. VoiceOver / TalkBack pass on skill Confirm/Reject.

Do **not** claim device testing for Step 5.5.

---

## 7. Defects and fixes (minimal)

| ID | Defect | Fix | Status |
| --- | --- | --- | --- |
| D1 | Confirmed skills stayed in “Needs your review” with Confirm/Reject (API left `needs_review` / `items_needing_review`) | Mobile `groupSkills` excludes `candidate_review===confirmed`; SkillCard shows “Confirmed by you” and hides actions; API clears `needs_review` on confirm and skips confirmed/rejected in review queue; bump **`ENGINE_VERSION` → `ri-v2.1.2`** so cached snapshots recompute | Fixed · re-verified in browser + API |
| D2 | (Prior Step 5.5) `resume/intelligence` missing Stack screen / footer scroll / confidence note dupe / evidence token boundaries | Already fixed earlier in session (`_layout`, padding, note filter, `evidence-2.1.1`) | Fixed |

No new product features added.

---

## 8. Regression

| Suite | Result |
| --- | --- |
| Mobile Vitest (full) | **32 passed** (was 31; +1 confirmed-skill grouping test) |
| Mobile `tsc --noEmit` | Clean |
| `tests/test_resume_intelligence_v2.py` | **19 passed** |

### Unchanged product areas (smoke / intent)

| Area | Classification |
| --- | --- |
| Upload / fact review / builder routes | **IMPLEMENTED** unchanged · entry CTAs only · full workflow **NOT TESTED** end-to-end this step |
| Candidate profile navigation | **TESTED IN BROWSER** (tabs + Resume insights) |
| Job discovery / applications | **NOT TESTED** this step (no code path changes in RI QA fixes) |
| Autonomous application consent | **NOT TESTED** this step (unaffected by RI client/API review-queue fix) |

---

## 9. Implementation inventory (Step 5 + 5.5)

| Item | Classification |
| --- | --- |
| `/resume/intelligence` screen | **IMPLEMENTED** · **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| Resume Quality + dimensions + recommendations | **IMPLEMENTED** · **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| Evidence-backed skill groups + review | **IMPLEMENTED** · **TESTED IN BROWSER** · **TESTED AGAINST LOCAL API** |
| Profile + Resume manager entry points | **IMPLEMENTED** · **TESTED IN BROWSER** |
| Mobile API client | **IMPLEMENTED** · **TESTED AGAINST LOCAL API** |
| Engine `ri-v2.1.2` review-queue hardening | **IMPLEMENTED** · **TESTED AGAINST LOCAL API** |
| Native device QA | **BLOCKED** / **DEFERRED** |
| Career Potential / OCR / ESCO import / Step 6 | **NOT STARTED** (out of scope) |

---

## 10. Stop

Step **5.5 complete**. Awaiting human review before Step 6.

**Do not** deploy to production. **Do not** enable paid AI. **Do not** start Step 6 without approval.
