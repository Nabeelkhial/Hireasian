# HireAsian repo design audit

**Scope:** Phase 1 of ultimate design pass · paths verified in-repo · APIs not invented  
**Date:** 2026-03-12  
**Depends on:** [docs/design-research/MOBBIN_SYNTHESIS.md](./design-research/MOBBIN_SYNTHESIS.md)

---

## 1. Monorepo map

| Path | Role |
| --- | --- |
| `apps/mobile` | Expo Router candidate app (`@hireasian/mobile`) |
| `apps/web` | Next.js 15 App Router — public + employer + ops |
| `services/api` | FastAPI; routers under `/api/v1` |
| `services/ingestion` | Board sync, normalize, geo, upsert |
| `packages/tokens` | `@hireasian/tokens` — TS + CSS |
| `packages/contracts` | Shared contracts |
| `design/` | Screenshots, `.dc.html`, tokens, brand, handoff |

**Surface split:** Expo = **candidate-only**. Emp* design frames ship on **web** `/employer/*` only. Mobile gate: `/employer-web`.

---

## 2. Brand / tokens

| Location | Contents |
| --- | --- |
| `design/tokens/tokens.json` | Canonical JSON |
| `design/tokens/tokens.css` | CSS variables + reduced-motion kill-switch |
| `packages/tokens/src/*` | TS exports |
| `apps/web/src/app/globals.css` | Imports design tokens CSS |

**Light palette (shipped):** ink `#14171A`, paper `#F6F4EF`, surface `#FFFFFF`, jade `#0F7A5C`, muted `#5B6168`, line `#DCD7CC`.  
**Fonts:** Space Grotesk (display) · Inter (body).  
**Frame:** 390×844, 24px side margin, 8px grid, 44px touch.

**Dark:** `[data-theme="dark"]` + `colorsDark` / `themeColors("dark")` landed in Phase 2 (`docs/design/PHASE2_UNIFIED_SYSTEM.md`). Default remains light jade/paper.

---

## 3. Mobile routes (`apps/mobile/app`)

Candidate inventory locked in `apps/mobile/lib/navigation/mobile-routes.ts`.

- Tabs: Today, Discover, Applications, Saved, AI Career, Profile  
- Jobs / apply / resume / career-potential / autonomous-apply / paywall / settings / notifications  
- **Employer product routes:** none  
- **Gate only:** `employer-web` — probes employer login, opens web `/employer/login`, never stores employer JWT  

---

## 4. Web routes (`apps/web/src/app`)

**Public:** `/`, `/product`, `/pricing`, `/talent`, `/login`, `/signup`, `/privacy`, `/terms`  
**Employer:** `/employer/*` (login, register, onboarding, jobs, pipeline, talent, interviews, messages, billing, settings, assistant, team, ATS)  
**Ops:** `/ops`, deletion-requests  

---

## 5. API surface (`services/api/app/api/v1/`)

| Router | Domain |
| --- | --- |
| `auth.py` | Candidate auth, me, delete/export, verify, reset |
| `jobs.py` | List/detail/related/report (Typesense or Postgres) |
| `swipes.py` / `saved.py` | Swipe + saved |
| `applications.py` | Prepare/track applications |
| `resumes.py` | Upload/parse/templates |
| `intelligence.py` | match-1.0, RI v2, job tailor/analysis, career-potential, assistant |
| `interview_prep.py` | Interview prep / mock |
| `autonomous_apply.py` | Consent, queue, campaigns |
| `entitlements.py` + `webhooks.py` | Plans / store billing hooks |
| `employer.py` | Full employer platform |
| `notifications.py` | Inbox + push prefs |
| `marketplace.py` / `admin_ops.py` / `health.py` | Marketplace, ops, health |

---

## 6. Motion libraries

| Lib | Present |
| --- | --- |
| `react-native-reanimated` + gesture-handler | Yes (mobile) |
| Custom `lib/motion/*`, BrandLoader, Shimmer, PressScale | Yes |
| Framer Motion / `motion` | **No** |
| Moti / Lottie | **No** |
| Web | CSS keyframes + reduced-motion |

---

## 7. Existing design docs

- `docs/design/*` — design system, motion, Mobbin library, Rezi, completeness, visual QA  
- `docs/design-research/MOBBIN_SYNTHESIS.md` — Phase 0 synthesis  
- `design/handoff.md`, `.cursor/rules/hireasian-design.mdc`  
- `docs/operations/MOBILE_EMPLOYER_*` — mobile employer isolation  

---

## 8. Gaps vs ultimate prompt (observational)

| Capability | Observation |
| --- | --- |
| Gyro parallax welcome | No `expo-sensors` usage |
| Framer Motion web | Not installed |
| Dark mode tokens | Docs only; CSS is light-only |
| Typesense UI | Backend search only; no Typesense-branded UI |
| Inline RI word diffs / mute rule | RI APIs exist; no diff editor UI found |
| 3–4 step onboarding | Current mobile onboarding is longer multi-step |
| $30Q / $99A paywall copy | Must verify against real entitlements before UI claims |
| Employer Kanban polish | Web employer exists; Ashby-level drawer/Kanban polish TBD |

See also: [BACKEND_DEPENDENCIES.md](./BACKEND_DEPENDENCIES.md).
