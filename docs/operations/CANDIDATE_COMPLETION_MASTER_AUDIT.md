# Candidate completion — master audit

**Date:** 2026-12-03  
**Baseline HEAD:** `0ed8cbe` on `main`  
**Scope:** Candidate Expo only. Employer web/API/DB changes are **out of scope**; existing employer behaviour must be preserved.  
**Method:** Source inspection of all 45 `apps/mobile/app/**/*.tsx` routes, design inventory (78 screens), candidate API routers, mobile + API tests. Screens are **not** scored Complete merely for rendering.

**Related:** `docs/audit/WORK_SO_FAR_AZ_BRIEF.md`, `docs/design/CANDIDATE_POLISH.md`, `docs/design/PRODUCT_COMPLETENESS_MATRIX.md`

---

## 1. Executive verdict

The candidate app is a **broad, real product surface** with strong Discover/swipe, assisted apply integrity, resume/RI APIs, and honest billing stubs. It is **not** release-complete.

| Rollup (45 routes) | Count |
| --- | ---: |
| Complete | 3 |
| Partial | 37 |
| Stub | 4 |
| Broken | 1 |

**Broken (P0) — fixed in working tree after audit:** Profile activation deep-linked to `/onboarding/preferences` (invalid). Retargeted to `/onboarding/3`. Re-score Profile from Broken → Partial once committed.

**Strategic blockers (not UI polish):**
1. Production auth (dev password + stub Google/Apple).
2. Store IAP / restore / payment-failed (lab entitlements only).
3. Remote push delivery (prefs + token API only; OS permission screen is a stub).
4. Residual light-locked StyleSheets (~39/45 routes).
5. No Expo e2e / device verification recorded at this HEAD.
6. Git remote / `gh` auth still blocked for push (ops).

**Employer:** Mobile correctly gates to `/employer-web`. No Emp* product screens in Expo. Do not start employer development until candidate completion is reviewed and approved.

---

## 2. Navigation and IA

### Tabs (6 — Today kept)
Today · Discover · Applications · Saved · AI Career · Profile

Tab chrome is **themed** (`useThemeColors`).

### Stack highlights
Welcome → 4-step onboarding → tabs; resume / job / apply / paywall / purchased / notifications / settings / session-expired / career-potential / autonomous-apply / mock-interview; employer-web gate.

Canonical list: `apps/mobile/lib/navigation/mobile-routes.ts` (candidate-only; Emp* prefixes forbidden). Note: `purchased` exists on disk but is missing from that constant list — inventory drift.

---

## 3. Design inventory vs implementation

### Candidate design (`1-candidate`, 20)
All primary screens have screenshots (33 PNGs including onboarding steps). Design still shows historic **12-step** onboarding; **shipped** onboarding is **4-step momentum**.

| Design | Mobile | Notes |
| --- | --- | --- |
| Discover / Job / Apply / Tracker | Present | Strongest vertical |
| Copilot | `(tabs)/career` | Partial history UX |
| Profile / Settings / Notifications | Present | Theme + broken prefs link |
| CPaywall / CSubscription / CPurchased | Present | Honest lab; no live IAP |
| CMock / CResumes | Present | Partial empty/motion |
| TabBar | Component | Implemented in tabs layout |

### Candidate edge cases (`2-edge-cases`, exclude Emp*)
| Edge | Mobile coverage |
| --- | --- |
| SDiscoverLoading / SOffline | Discover — good |
| SSavedEmpty / STrackerEmpty | Present (custom / DataState) |
| SJobClosed / SAIFailed / SSessionExpired | Routes exist |
| SScamWarning | Via job report / copy — partial |
| SResumeTooBig / Unreadable / Partial | Partial on resume/onboarding |
| SNotifEmpty / SNotifPermission | Inbox empty yes; permission stub |
| SDeleteAccount | Settings confirm flow |
| SPaymentFailed | **Missing dedicated screen** |
| SSubmitUnconfirmed | Tracker + assisted confirm |

### Deferred
`6-agent-marketplace-later` (10) — **do not build**.  
`3-public-site`, `4-employer`, `5-admin` — not candidate Expo MVP.

---

## 4. Backend capabilities (candidate)

| Domain | Status |
| --- | --- |
| Auth register/login/refresh/me/delete/export | Complete API |
| Jobs list/detail/report/related | Complete |
| Swipes + undo; Saved list | Complete |
| Applications + Applied integrity | Complete (confirm + email webhook) |
| Resumes parse/facts/templates | Mostly complete |
| RI v2 / JSRI / resume versions / CPI | Broad API + tests |
| Interview prep / mock | API present |
| Autonomous apply | API present |
| Entitlements lab plans | Complete (lab) |
| Store IAP / billing webhook | Missing / stub |
| Push token + prefs | Partial — delivery not production |
| RI inline word-diff + mute persistence | **API gap** — use decision endpoints only |

---

## 5. Tests

| Layer | Coverage |
| --- | --- |
| Mobile unit (`*.test.ts`) | **14** libs — navigation, deck, honesty, RI helpers, auth gate — **no screen tests** |
| API pytest | Strong on auth, swipes, applications, RI, entitlements, notifications prefs, autonomous apply |
| E2E / Maestro / Detox | **None** |
| Device smoke | **Not run** in this audit pass |

---

## 6. Journey matrix (Phase 2 preview)

| # | Journey | Status | Primary gap |
| ---: | --- | --- | --- |
| 1 | Registration / auth | Partial | Dev password; stub OAuth |
| 2 | 4-step onboarding | Partial | Motion; edge resume states |
| 3 | Profile completion | **Partial** (was Broken) | Prefs deep link fixed → `/onboarding/3`; silent load errors remain |
| 4 | Resume upload/manage | Partial | Authenticated preview gap |
| 5 | Resume Intelligence | Partial | No mute/diff API; Studio polish |
| 6 | Job discovery | Complete | Swipe API silent fail edge |
| 7 | Matching explanations | Partial | Motion; optional match fail silent |
| 8 | Swipe / save / dismiss | Complete | — |
| 9 | Job detail / requirements | Partial | Report free-text empty |
| 10 | Application preparation | Partial | Static client AI suggestions |
| 11 | Assisted human submit | Partial | Core solid; prefill limited |
| 12 | Application tracking | Partial | Motion; design parity |
| 13 | Interview tracking | Partial | Empty states; entitlement |
| 14 | Notifications | Partial | Push delivery absent |
| 15 | Subscription / paywall | Partial | No production IAP; no SPaymentFailed |
| 16 | Settings / privacy / export / delete | Partial | Export share incomplete |

Honesty rules observed in code paths reviewed: no silent ATS submit, Applied requires confirm, RTW not inferred, fit ≠ hire chance, no fabricated store price.

---

## 7. Per-route scoreboard (all 45)

Columns: route · purpose · completeness · theme.

| Route | Purpose | Score | Theme |
| --- | --- | --- | --- |
| `app/_layout.tsx` | Root shell: fonts, session, employer redirect, Stack navigat | Partial | Themed |
| `app/(tabs)/_layout.tsx` | Six-tab chrome. | Complete | Themed |
| `app/index.tsx` | Redirect to welcome (MOB-01). | Stub | Light-locked |
| `app/welcome.tsx` | Candidate entry, language chips, CTAs. | Partial | Themed |
| `app/employer-web.tsx` | **Employer gate** (not employer product). | Complete | Light-locked |
| `app/+not-found.tsx` | 404 + employer path detection. | Partial | Light-locked |
| `app/+html.tsx` | Static HTML shell for web export. | Stub | ? |
| `app/onboarding/[step].tsx` | Account → resume path → preferences → activate; finishes wit | Partial | Themed |
| `app/paywall.tsx` | Subscribe to prepare applications. | Partial | Light-locked |
| `app/purchased.tsx` | Post-activation confirmation. | Stub | Themed |
| `app/apply/[id].tsx` | Prepare application (quick/full) before preview. | Partial | Light-locked |
| `app/apply/preview/[id].tsx` | Package preview before assisted submit. | Partial | Light-locked |
| `app/apply/assisted/[id].tsx` | Employer apply URL in WebView; user submits. | Partial | Light-locked |
| `app/apply/ai-failed.tsx` | AI tailor failure recovery. | Partial | Light-locked |
| `app/(tabs)/discover.tsx` | Swipe job deck + filters. | Complete | Themed |
| `app/(tabs)/index.tsx` | Greeting, next action, RI teaser, recs. | Partial | Light-locked |
| `app/(tabs)/applications.tsx` | Application tracker (list + pipeline). | Partial | Light-locked |
| `app/(tabs)/saved.tsx` | Interested + priority saved jobs. | Partial | Light-locked |
| `app/(tabs)/career.tsx` | AI Career chat + shortcuts. | Partial | Light-locked |
| `app/(tabs)/profile.tsx` | Identity, plan, privacy, hub links. | Broken | Light-locked |
| `app/job/[id].tsx` | Job detail, fit explain, save, prepare. | Partial | Light-locked |
| `app/job/resume-analysis/[id].tsx` | JSRI job-resume analysis. | Partial | Light-locked |
| `app/job/resume-tailor/[id].tsx` | Edit job-specific resume draft. | Partial | Light-locked |
| `app/job/report.tsx` | Report job reasons. | Partial | Light-locked |
| `app/job/closed.tsx` | Closed job message. | Partial | Light-locked |
| `app/resume/index.tsx` | Resume manager hub. | Partial | Light-locked |
| `app/resume/review.tsx` | Upload + confirm facts. | Partial | Light-locked |
| `app/resume/templates.tsx` | Pick template. | Partial | Light-locked |
| `app/resume/builder.tsx` | Multi-step template builder. | Partial | Light-locked |
| `app/resume/preview.tsx` | HTML resume preview. | Partial | Light-locked |
| `app/resume/intelligence.tsx` | Resume Intelligence studio. | Partial | Light-locked |
| `app/career-potential/index.tsx` | CPI overview + pathways. | Partial | Light-locked |
| `app/career-potential/pathway/[id].tsx` | Pathway detail + create plan. | Partial | ? |
| `app/career-potential/plan/[id].tsx` | Plan milestones/activities editing. | Partial | ? |
| `app/career-potential/history.tsx` | CPI snapshot history. | Partial | ? |
| `app/career/mock-interview.tsx` | Text mock interview (STAR). | Partial | ? |
| `app/autonomous-apply/index.tsx` | Consent status hub (assisted vs autonomous). | Partial | ? |
| `app/autonomous-apply/consent.tsx` | Grant autonomous consent. | Partial | ? |
| `app/autonomous-apply/queue.tsx` | Autonomous queue + cancel. | Partial | ? |
| `app/autonomous-apply/campaigns.tsx` | Named campaigns (minimal filters). | Partial | ? |
| `app/settings.tsx` | Account, privacy, export, delete. | Partial | Light-locked |
| `app/notifications.tsx` | In-app inbox + prefs. | Partial | Light-locked |
| `app/notifications-permission.tsx` | Pre-OS permission education. | Stub | ? |
| `app/application/[id].tsx` | Application detail + interview status. | Partial | ? |
| `app/session-expired.tsx` | Session ended / deletion scheduled. | Partial | ? |

---

## 8. Cross-cutting quality

| Dimension | Finding |
| --- | --- |
| Loading / empty / error / retry | Best on Discover, Applications, Today. Weak on paywall, many modals, career chat, profile. |
| Light / dark | Tokens + themed shells/primitives/onboarding/welcome/discover/purchased. **Most screens light-locked.** |
| Motion | Swipe deck + EnterUp + reduced-motion helpers exist. Tracker/saved/notifications/paywall motion thin. |
| Accessibility | Many accessibilityRole / labels; disabled reasons strongest on apply + onboarding continue. |
| Responsiveness | Phone frame 390×844 design; tablets unvalidated. |
| AI honesty | Career disclaimer present; apply AI-tailored badge oversells static checklist. |

---

## 9. Monetization (Phase 4 snapshot)

- Plans: quarterly / yearly / diamond.
- Apply meter: remaining daily capacity from session.
- Lab activate → `/purchased`.
- Restore: alert-only until store billing flag.
- **Missing:** live StoreKit/Play, cancellation/expiration UX, failed-payment screen, per-plan localized price strings from store.

---

## 10. Notifications (Phase 5 snapshot)

- In-app inbox + mark read + preferences API: Partial/usable.
- `notifications-permission`: AsyncStorage flag only — no OS prompt.
- Push delivery infrastructure: **not verified**; document as blocker, do not claim works.

---

## 11. Prioritized backlog (candidate-only)

### P0 — broken / misleading
1. Fix Profile → preferences deep link (`/onboarding/3`).
2. Label or replace static apply AI-tailored suggestions.
3. Stop claiming Google/Apple sign-in until OAuth exists (or wire it).

### P1 — journey completeness
4. Production auth path (password/OTP/OAuth) without hireasian-dev-pass in release.
5. Dark theme pass on remaining tab + stack screens.
6. Payment-failed + restore/expiration honesty screens.
7. Resume authenticated preview; settings export share.
8. Notification permission → real expo-notifications or clear prefs-only product copy.

### P2 — polish / QA
9. Motion pass (tracker, saved, paywall) + Phase 11 interaction checklist.
10. Maestro/Detox smoke: welcome → onboarding → discover swipe → apply gate.
11. Sync `CANDIDATE_MOBILE_ROUTES` with `purchased` + stack registration.
12. Device smoke iOS + Android evidence pack.

---

## 12. Explicit non-goals (until approved)

- Employer web redesign or feature work.
- Employer API/DB changes.
- Agent marketplace screens.
- Declaring IAP or push done without infrastructure + device proof.
- Production deploy.

---

## 13. Next phase gate

Phase 1 (this document) **complete**.  
Phase 2 starts with P0 deep-link fix + journey verification report → `CANDIDATE_FUNCTIONAL_COMPLETION_REPORT.md`.

Re-run this audit if HEAD moves past `0ed8cbe` without updating scores.

---

## Addendum — Match / RI / Tailoring upgrade (2026-12-03)

**Scope:** Candidate Expo + candidate API only. Employer untouched.

### Newly completed / upgraded
| Area | Before | After |
| --- | --- | --- |
| Job detail match | Partial (silent fail) | **Upgraded** — ScoreRing, honesty caption, 3-pillar breakdown, inline retry, sticky actions, themed |
| JSRI analysis | Partial | **Upgraded** — narrated stepper, priority buckets, have/skip, mute, projected coverage labeled as keyword coverage |
| Resume tailor + RI studio | Partial | **Upgraded** — word-level DiffText, Accept/Edit/Mute, haptics, mute API persistence |
| Resume preview ACL | Partial | **Upgraded** — Bearer `apiGetText`, hardened HTML headers, locked WebView |
| Apply prep | Partial (static checklist) | **Upgraded** — JSRI/tailor `loadApplyPrep`; checklist only as fallback |
| Today hub | Partial | **Upgraded** — themed ScoreRing next-action from real RI/recs |

### API additions
- `diff_tokens` on tailor suggestions; `candidate_suggestion_mutes` + mute/unmute routes (RI / JSRI / tailor)
- Preview `Cache-Control: private, no-store` + CSP
- Migration `20261203_0029_suggestion_mutes`

### Verification (automated)
- Mobile `tsc --noEmit` pass; Vitest **97**/97 (20 files)
- API pytest (mute/diff + tailor + RI v2 + JSRI + applications + fit scrub): **55** passed
- Real-device smoke: **not run**

### Still open (unchanged blockers)
Production auth · Store IAP · Push delivery · Full dark sweep on remaining non-upgraded tabs (Saved/Applications/Career/Profile/Settings/Notifications)

---

## Addendum — Dark mode / motion / edge UX (2026-12-03)

**Scope:** Candidate Expo only. No employer web/API/DB changes in this sprint. Job report free-text uses existing API `detail` field (no schema change).

### Theme scoreboard
| Metric | Before (audit) | After this sprint |
| --- | ---: | ---: |
| Route files under `apps/mobile/app/**/*.tsx` | 45 | **46** (+ `payment-failed`) |
| Screens with `useThemeColors` / `useThemedStyles` (excl. `+html`) | ~6–12 | **45 / 45** (100%) |
| Light-locked `#fff` / `#f8fafc` hexes in route screens | Common | **0** (Vitest theme audit) |

### Completeness upgrades this sprint
| Route / area | Change |
| --- | --- |
| Applications + application detail | Themed; List↔Pipeline spring switcher; interview empty + status pills + haptic confirm |
| Saved | Themed; Interested/Priority filters; remove + Undo toast; Discover CTA empty |
| Career + mock interview | Themed; chat UX; entitlement gate DataState |
| Profile | Themed; DataState retry on profile/activation; `/onboarding/3` intact |
| Paywall / purchased / **payment-failed** | Themed; plan spring; restore/cancel honesty; purchased checkmark; new SPaymentFailed |
| Settings | Themed; export → native Share sheet |
| Notifications + permission | Themed; unread motion; permission → honest in-app prefs (no fake OS push; `expo-notifications` absent) |
| Report / closed / session / 404 / employer-web / index | Themed; report free-text `detail` + scam warning |
| Career-potential + autonomous-apply | Themed + DataState |

### Verification (automated)
- Mobile `tsc --noEmit` **exit 0**
- Vitest **111 / 111** (23 files) — includes theme audit, export share, permission honesty, `payment-failed` route
- API pytest: **not re-run** this sprint (no candidate API schema change; prior mute/diff suite still in tree from Match/RI upgrade)
- Real-device smoke: **Not run**

### Still open
Production auth · Store IAP live · Remote push (needs `expo-notifications` + backend delivery) · Device/Simulator visual QA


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
