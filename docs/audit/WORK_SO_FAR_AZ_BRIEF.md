# HireAsian — A–Z brief of work so far

**Audit date:** 2026-12-03  
**HEAD:** `0ed8cbe` — *feat: candidate polish, platform surface, and design loop landings*  
**Repo state:** Clean working tree on `main`; **no git remote configured**; GitHub `gh` auth currently invalid (push blocked).  
**Scope of this brief:** Everything landed from repo init through candidate polish plan D, including platform APIs, employer web, design loops, and honesty gaps.

---

## Executive verdict

HireAsian is past scaffolding: a real multi-surface product is in-tree.

| Layer | Maturity |
| --- | --- |
| Candidate Expo app | **High** — full IA, polish pass D landed |
| Public + employer Next web | **Medium–high** — routes exist; authenticated employer smoke incomplete |
| FastAPI + migrations | **High** — 16 routers, 29 Alembic revisions, 56 API test modules |
| Ingestion | **Medium–high** — Greenhouse+ multi-source normalize/upsert |
| Design system / docs | **High** — tokens, handoff, loop reports |
| Production billing / IAP | **Not started** (intentionally honest placeholders) |
| Agent marketplace (`6-*`) | **Deferred by design rule** |
| Remote push | **Blocked** (no remote + broken `gh` auth) |

**One-line:** Candidate MVP is design-complete enough to smoke on device; employer web and store billing still need human/authenticated and ops work; do not treat the mega-commit as “production launch ready.”

---

## A — Ambition & product thesis

AI-native job marketplace: **candidate mobile first**, public marketing + **employer ATS on web**, FastAPI backend, OSS-style job ingestion. Non-negotiables from design rules:

- Match ≠ chance of getting hired  
- Never auto-infer right-to-work  
- Never mark Applied without confirmation  
- Ranking never uses protected attributes  
- Emp* phone frames → **web only**; Expo is candidate-only  
- No hard-coded `US$9.99`; no inventing Plus/trial  

---

## B — Backend (API)

**Stack:** FastAPI + SQLAlchemy + Alembic; Postgres (Docker) with SQLite fallback.

**Routers under `/api/v1`:** health, auth, jobs, swipes, saved, applications, autonomous_apply, notifications, resumes, entitlements, intelligence, interview_prep, employer, marketplace, admin_ops, webhooks.

**Migrations:** 29 revisions (jobs → applications → resume master → employer platform → autonomous apply → RI v2 → JSRI → career potential → interviews, etc.).

**Tests:** ~56 `test_*.py` modules (auth, entitlements, matching fairness, RI, employer, autonomous apply, ops, …).

**Honesty seams:** entitlements lab path; Typesense/Temporal optional with Postgres/`run_workflow` fallbacks.

---

## C — Candidate mobile (Expo)

**Tabs (6, Today kept):** Today · Discover · Applications · Saved · Career · Profile  

**Major stacks (45 route files):** welcome, 4-step momentum onboarding, resume studio, job detail + JSRI/tailor, apply/preview/assisted, paywall + **purchased**, autonomous apply, career potential, notifications, settings, session-expired, employer-web gate.

**Plan D polish (just landed):**

1. Theme roots — Button / DataState / MatchPill / ScoreRing + stack/tab shells; onboarding StyleSheet themed; WelcomeDeck shadow tokenized  
2. Swipe parity — card elevation, next-card spring `0.96→1`, PRIORITY stamp + button twin, reduced motion  
3. Discover chrome — Edit preferences → Profile; empty CTAs aligned feed ↔ deck  
4. Apply meter + paywall honesty + `/purchased`  
5. `tsc --noEmit` clean; note in `docs/design/CANDIDATE_POLISH.md`

**Lib tests:** 14 mobile `*.test.ts` (billing honesty, tracker, auth gate, career, RI helpers, …).

---

## D — Design system & tokens

- Source of truth: `design/` (78 inventory screens, screenshots, `.dc.html`, `handoff.md`)  
- Package: `@hireasian/tokens` (+ CSS / Tailwind preset); dark tokens + motion helpers  
- Docs: `HIREASIAN_DESIGN_SYSTEM.md`, `HIREASIAN_MOTION_SYSTEM.md`, `PHASE2_UNIFIED_SYSTEM.md`  
- Primitives: MatchPill, ScoreRing, DataState, BrandLoader, motion PressScale / Shimmer  

---

## E — Employer (web only)

**Routes:** `/employer/*` — login/register/onboarding, jobs CRUD, pipeline Kanban/table + drawer, talent, team, billing, interviews, messages, ATS deep links, settings, assistant.

**Mobile:** employers hitting Expo → `/employer-web` (no Emp* product screens in the app).

**Gap:** live authenticated pipeline DnD / drawer browser smoke still recommended (code path verified in design loops; not fully browser-smoked with auth).

---

## F — Fairness & product honesty

Guarded in copy + tests:

- Fit framed as profile–job match, not hire probability  
- Paywall: quarterly / yearly / diamond only; lab vs store flags in `lib/billing/honesty.ts`  
- Consent / right-to-work never inferred  
- Applied integrity (confirm / employer reply)  

Known honesty gaps (do not fake): live IAP, RI mute/diff persistence APIs, fabricated store prices.

---

## G — Gaps (honest register)

| Gap | Severity | Notes |
| --- | --- | --- |
| No git remote / broken `gh` auth | Ops | Commit local only |
| Store IAP not wired | Launch | Lab entitlements in `__DEV__` |
| Dark theme not universal | UX | Roots + many screens; not every surface |
| README stale bits | Docs | Still mentions 12-step onboarding; Today missing from tab list in places |
| Browser VQA @ multi breakpoints | QA | Partial Loop2; authenticated employer pending |
| Notifications / Settings polish | Product | Partial in completeness matrix |
| Inline RI word-diff + mute rules | Backend | Session dismiss only |
| Agent marketplace | Deferred | `6-agent-marketplace-later` |

---

## H — Handoff inventory

| Area | Design screens (approx) |
| --- | --- |
| 1-candidate | 20 |
| 2-edge-cases | (in inventory) |
| 3-public-site | — |
| 4-employer | 13 |
| 5-admin | — |
| 6-agent-marketplace-later | 10 (do not build unless asked) |
| **Inventory total** | **78** |

Behaviour bible: `design/handoff.md` (swipe thresholds, onboarding, paywall, ranking rules).

---

## I — Ingestion

Python package `hireasian_ingestion`: Greenhouse normalize/upsert, multi-adapter fixtures (Lever, RemoteOK), dedupe/fingerprint/geo/quality/registry/sync, CLI.  
Tests: normalize, upsert, geo, multi-normalize, phase4 intelligence, sync isolation.

---

## J — Jobs & matching

Jobs list/detail with search filters; Typesense when up else Postgres ILIKE.  
Swipes: pass / interested / priority + undo.  
Matching engine + fairness tests on API.  
Fit UI: MatchPill / ScoreRing / fit reasons — never hire %.

---

## K — Known blockers to “ship”

1. Re-auth GitHub / add remote → push `0ed8cbe`  
2. Device smoke: gyro welcome, Discover PRIORITY/Undo, apply→paywall→purchased (lab)  
3. Authenticated employer pipeline smoke  
4. Decide when to wire RevenueCat / store billing flags  

---

## L — Local stack

Docker Compose: Postgres 16, Redis, Typesense, API, worker; optional Temporal / web / mobile profiles.  
CI workflow present: `.github/workflows/ci.yml`.  
Personas under `fixtures/personas/`; `scripts/persona_smoke.py`.

---

## M — Motion

Shared easing/springs (`SPRING_FLY`, `SPRING_SNAP`), `useReducedMotion`, welcome gyro parallax, swipe fly/snap, next-card scale spring, web HeroParallax.  
Rule: every swipe has a button twin.

---

## N — Notifications

Mobile: preferences + permission screens; API notifications router.  
Completeness: Partial (states/motion incomplete vs design).

---

## O — Onboarding

Momentum **4 steps** (Account → Resume → Preferences → Activate) with themed inputs/chips, country picker, employer JWT gate.  
Older README “12-step” language is outdated.

---

## P — Paywall & plans

Plans: quarterly · yearly · diamond (`PLAN_LINES`, localized price placeholder).  
Flags: `EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS`, `EXPO_PUBLIC_STORE_BILLING`.  
Success: `/purchased` after lab activate.  
Apply screen: “X of Y left today” meter from session entitlements.

---

## Q — QA & verification

| Check | Status |
| --- | --- |
| Mobile `tsc --noEmit` | Pass (at polish land) |
| Tokens vitest | Pass (prior loop report) |
| Web `tsc` | Pass (prior loop report) |
| API pytest suite | Large; run in CI/local Docker |
| Device / browser smoke checklist | Open (see Y) |
| Hard-coded US$9.99 in apps | Not found (copy only warns against it) |

---

## R — Resume intelligence

Master resume workflow, RI v2 models/API, job-specific RI + tailor routes, career potential pathways/plans, interview prep endpoints.  
Mobile: resume index/review/builder/templates/intelligence; job resume-analysis / resume-tailor.

---

## S — Security & auth

Candidate JWT session (secure storage + refresh seams), employer JWT rejected on mobile hydrate → employer-web.  
Auth tokens, email verify, refresh sessions, soft-delete / org deletion ops.  
Do not commit `*.db`, `uploads/`, `backups/` (now gitignored).

---

## T — Theme (dark / light)

`useThemeColors` / `useThemedStyles`; tab/stack chrome themed; welcome/onboarding/Discover polish pass.  
Web: `data-theme` + ThemeToggle (Loop2).  
Remaining: not every legacy StyleSheet is dark-proof.

---

## U — Ultimate design loop status

Phases 0–7 reported complete in `docs/PRODUCT_DESIGN_COMPLETENESS_REPORT.md`.  
Loop2 visual QA stopped with remaining human/external items.  
Candidate polish plan **D** completed after that loop (theme → swipe → Discover → apply/paywall).

---

## V — Visual QA

Artifacts: `VISUAL_QA_REPORT.md`, `VISUAL_QA_LOOP2.md` (hero light/dark, employer login inheritance).  
Not fully done: multi-breakpoint systematic pass; authenticated Kanban; Expo device gyro/haptics.

---

## W — Web (public)

`/`, `/product`, `/pricing`, `/talent`, `/signup`, `/login`, `/privacy`, `/terms`, plus `/ops/*` deletion tooling.  
Marketing dual-CTA / brand-first hero refined in design loops.

---

## X — Explicitly deferred / out of scope (current)

- Collapsing 6 tabs → 5 (Today stays)  
- Emp* mobile implementation  
- `6-agent-marketplace-later` screens  
- Production IAP checkout  
- Inventing Plus / free trial  

---

## Y — Yet to smoke (recommended next)

1. Expo dark: welcome + onboarding  
2. Discover: swipe INTERESTED/PASS/PRIORITY + Undo  
3. Apply: entitlement gate → paywall → lab activate → purchased  
4. Web: hero @ 1440 + 390; employer pipeline with real auth  
5. `docker compose` health + persona smoke  
6. Fix remote + push  

---

## Z — Zoom-out scorecard

| Dimension | Score (1–5) | Comment |
| --- | --- | --- |
| Product clarity | 5 | Rules and surface split are sharp |
| Candidate UX completeness | 4 | Polish D landed; spot-check open |
| Employer UX completeness | 3.5 | Built; auth smoke thin |
| Backend breadth | 4.5 | Broad domain coverage + tests |
| Design fidelity | 4 | Tokens + handoff; pixel pass incomplete |
| Billing readiness | 1.5 | Honest stubs only |
| Ops / ship hygiene | 2.5 | CI exists; remote/auth broken; README drift |
| Docs density | 5 | Architecture + design research heavy |

**Recommended next engineering focus (ordered):**

1. Push hygiene (remote + auth)  
2. Device smoke of candidate polish D  
3. README sync (4-step onboarding, 6 tabs including Today)  
4. Authenticated employer pipeline VQA  
5. Only then: IAP wiring or tab IA change if product asks  

---

## Evidence index

| Artifact | Path |
| --- | --- |
| This brief | `docs/audit/WORK_SO_FAR_AZ_BRIEF.md` |
| Candidate polish | `docs/design/CANDIDATE_POLISH.md` |
| Completeness report | `docs/PRODUCT_DESIGN_COMPLETENESS_REPORT.md` |
| Completeness matrix | `docs/design/PRODUCT_COMPLETENESS_MATRIX.md` |
| Loop2 VQA | `docs/design/VISUAL_QA_LOOP2.md` |
| Design handoff | `design/handoff.md` |
| HEAD commit | `0ed8cbe` |
