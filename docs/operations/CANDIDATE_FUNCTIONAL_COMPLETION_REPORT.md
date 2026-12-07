# Candidate functional completion report

**Date:** 2026-12-03  
**Baseline:** Master audit at `docs/operations/CANDIDATE_COMPLETION_MASTER_AUDIT.md`  
**HEAD at audit:** `0ed8cbe` (+ P0 fixes in working tree: prefs deep link, welcome OAuth honesty, apply checklist label, `purchased` route inventory)  
**Method:** Code-path verification of 16 journeys. **Not** live device E2E. Employer surfaces untouched.

---

## Honesty rules check

| Rule | Status |
| --- | --- |
| Never silently submit external ATS | **Pass** — assisted WebView; user confirms |
| Never fabricate application outcomes | **Pass** — Applied needs confirm / email |
| Never bypass CAPTCHA | **Pass** — no CAPTCHA solver |
| Never fabricate work authorization | **Pass** — user-answered RTW; not inferred |
| Fit ≠ hire chance | **Pass** — copy + tests |
| No hard-coded US$9.99 checkout | **Pass** — localized placeholder / lab |

---

## Journey verification (1–16)

| # | Journey | Result | Evidence / gap |
| ---: | --- | --- | --- |
| 1 | Registration / auth | **Partial** | Register/login API wired in onboarding; **dev password**; OAuth buttons removed/replaced with honesty note (P0 fix) |
| 2 | Four-step onboarding | **Partial** | Steps 1–4 live; validation labels; themed; skip prefs only |
| 3 | Profile completion | **Fixed → Partial** | Deep link was **Broken** (`/onboarding/preferences`); retargeted to `/onboarding/3`. Silent load errors remain |
| 4 | Resume upload / manage | **Partial** | Upload/parse/facts/templates/builder; browser preview ACL gap |
| 5 | Resume Intelligence | **Partial** | Analyze + skill confirm/reject; no mute/diff API |
| 6 | Job discovery | **Pass (core)** | Filters, skeleton, offline, empty CTAs |
| 7 | Matching explanations | **Partial** | Match endpoint + MatchPill; silent optional fail |
| 8 | Swipe / save / dismiss | **Pass** | Pass/interested/priority + buttons + undo; Saved from swipes |
| 9 | Job detail / requirements | **Partial** | Detail + closed + report; free-text report empty |
| 10 | Application preparation | **Partial** | Meter + gates; suggestions now labeled **Prep checklist** (not AI-tailored) |
| 11 | Assisted human apply | **Partial → Improved** | Local Fill Step toolbar + screening Q&A cache; Applied still human-confirm only; device smoke pending |
| 12 | Application tracking | **Partial** | List + pipeline + detail + interview-status |
| 13 | Interview tracking | **Partial** | Mock interview + application interview-status; empty weak |
| 14 | Notifications | **Partial** | Inbox + prefs; push delivery **not** claimed |
| 15 | Subscription / paywall | **Partial** | Lab plan activate → purchased; store IAP external |
| 16 | Settings / export / delete | **Partial** | Privacy, export fetch, DELETE confirm; share sheet later |

---

## P0 fixes landed this phase

1. Profile activation → `/onboarding/3`  
2. Welcome: removed fake Google/Apple CTAs; honesty copy  
3. Apply: badge `Prep checklist` (static suggestions honesty)  
4. `CANDIDATE_MOBILE_ROUTES` includes `purchased`

---

## Remaining functional blockers for “complete”

1. Production auth (no `hireasian-dev-pass` in release builds)  
2. Store IAP + payment-failed + restore/expiration UX  
3. Push delivery + real OS permission  
4. Authenticated resume preview  
5. Wire apply prep to real tailor suggestions **or** keep checklist labeling forever  

---

## Employer

No employer files modified for feature work. Mobile employer-web gate preserved.

---

## Addendum — Match / RI / Tailoring (2026-12-03)

| # | Journey | Updated status |
| ---: | --- | --- |
| 5 | Resume Intelligence | **Partial → Stronger Partial / Beta** — mute + diff + ScoreRing milestone haptic; no Grammarly-style invent |
| 7 | Matching explanations | **Partial → Upgraded** — retry + pillars + honesty caption |
| 9 | Job detail / requirements | **Partial → Upgraded** — tailor bridge + sticky bar |
| 10 | Application preparation | **Partial → Upgraded** — real JSRI/tailor prep; checklist fallback only |

Automated: mobile 97 vitest; API 55 related pytest. Device smoke still outstanding.

---

## Addendum — Dark mode / edge UX journeys (2026-12-03)

| # | Journey | Updated status |
| ---: | --- | --- |
| 3 | Profile completion | **Partial → Stronger Partial** — DataState retry; still no production auth |
| 9 | Job detail / report | **Partial → Upgraded** — free-text `detail` + scam warning; themed closed/report |
| 12 | Application tracking | **Partial → Upgraded** — themed List/Pipeline motion + interview empty |
| 13 | Interview tracking | **Partial → Upgraded** — empty state + pills + haptic; mock-interview entitlement gate |
| 14 | Notifications | **Partial → Honest Partial** — prefs API wired; OS push **not** claimed (`expo-notifications` absent) |
| 15 | Monetization | **Partial → Upgraded** — themed paywall; purchased complete; **payment-failed** shipped; restore/cancel copy gated; live IAP still off |
| 16 | Settings / export / delete | **Partial → Upgraded** — export opens Share sheet; delete preserved |

Automated: mobile 111 vitest; tsc 0. Device smoke: **Not run**.


---

## Addendum — Assisted WebView local autofill & screening Q&A cache (2026-12-04)

**Scope:** Candidate API + Candidate Expo assisted apply only. No employer web/API/DB changes in this sprint.

### What shipped
| Area | Detail |
| --- | --- |
| Migration | `20261204_0030_candidate_screening_answers` — unique `(user_id, normalized_question_hash)` |
| API | `GET/PUT/DELETE /api/v1/candidate/screening-answers`; `GET /api/v1/candidate/applications/autofill-context/{job_id}` |
| Honesty | `verified_facts` returns `null` for unanswered RTW / visa / salary (never inferred) |
| Mobile engine | `apps/mobile/lib/autofill/` — normalize, semantic matcher, audited WebView bridge scripts |
| UI | `app/apply/assisted/[id].tsx` — Fill Step / Questions / Resume & Facts toolbar; CAPTCHA notice; confirmation highlights Mark Applied without auto-status |

### Guardrails encoded
- Bridge scripts forbid `document.cookie`, `localStorage`, `sessionStorage`, `.submit()`
- Fill uses native value setters + `input`/`change`/`blur` only; never clicks Submit/Next/Apply
- Password / hidden / EEO / CAPTCHA fields excluded or `manual_only` / `needs_user_input`

### Verification (automated)
- Mobile `tsc --noEmit` **exit 0**
- Vitest **131 / 131** (29 files) — +7 autofill tests vs prior 124
- API pytest `tests/test_screening_answers.py` **4 / 4** (+ isolation, normalize dedupe, RTW null honesty)
- Real-device autofill smoke: **Not run** (honest) — use physical device + ATS form when available

### Still open
Device/Simulator visual QA of Fill Step on LinkedIn Easy Apply / Workday · Store IAP · Push · Production auth
