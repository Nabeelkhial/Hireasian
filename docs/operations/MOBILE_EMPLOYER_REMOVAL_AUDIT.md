# Mobile employer removal — Phase 1 audit (corrected)

**Date:** 2026-03-12 (corrected after review)  
**Scope:** Expo mobile app (`apps/mobile`) + design surface split  
**Constraint:** Do not remove web employer UX, backend employer APIs, models, migrations, or data

---

## Correction

Earlier drafts incorrectly claimed employer screens “did not exist.”

**They do exist** — as the HireAsian design source of truth for the recruiter product:

| Design asset | What it is |
|--------------|------------|
| `design/screens/4-employer/Emp*.dc.html` (13 screens) | Phone-framed (390×844) employer product UI |
| `EmpOnboard` | Employer onboarding / entry |
| `EmpCompany` | Company profile |
| `EmpDashboard` | Recruiter home / AI ranking |
| `EmpJobCreate` / `EmpJobManage` | Job create & manage |
| `EmpTalent` / `EmpCandidate` / `EmpShortlist` | Discovery & profiles |
| `EmpPipeline` / `EmpSchedule` / `EmpMessages` / `EmpTeam` | Pipeline, interviews, inbox, team |
| `EmpRankFeedback` | Ranking feedback |
| `SEmpVerifyPending` / `SEmpNoMatches` | Employer edge cases |
| `design/preview/TabBar.html` employer set | Overview · Jobs · Talent · AI Agents · Pipeline |
| `design/handoff.md` | Spec’d employer tab bar + Emp* flows |

Screenshots live under `design/screenshots/4-employer/`.

### Where those screens ship

| Layer | Status |
|-------|--------|
| **Design (phone frames)** | Present — Emp* / employer TabBar |
| **Expo `apps/mobile`** | Emp* were **never implemented as React Native routes**. Candidate-only routes only. |
| **Web `apps/web/src/app/employer/**`** | Full employer login, register, onboarding, dashboard, jobs, talent, pipeline, interviews, billing, etc. |
| **Backend** | `/api/v1/employer/*` intact |

So the “employer login and screens” you are referring to are real product surfaces in **design + web**. The mobile-removal work is: **stop treating Emp* as an Expo build target**, isolate Expo as candidate-only, and keep web/API employer intact.

---

## Executive finding

1. **Design** still defines a complete employer mobile-framed experience (login/onboarding through pipeline).
2. **Expo** must not implement that experience; add gate + JWT isolation instead.
3. **Web + backend** remain the employer runtime.
4. Candidate copy that mentions employers (privacy, apply honesty) stays on mobile.

---

## 1. Expo mobile structure (candidate — keep)

| Path | Role |
|------|------|
| `apps/mobile/app/` | Expo Router — candidate journeys |
| `apps/mobile/app/(tabs)/` | Today, Discover, Applications, Saved, AI Career, Profile |
| `apps/mobile/stores/session.ts` | Candidate JWT only (`typ: "candidate"`) |

Auth: `/api/v1/auth/*`. Employer auth is separate (`typ: "employer"`).

---

## 2. Employer mobile design inventory (do not build in Expo)

| Design name | Intended web route (not Expo) |
|-------------|-------------------------------|
| EmpOnboard | `/employer/onboarding` (+ login/register) |
| EmpCompany | `/employer` company / setup |
| EmpDashboard | `/employer` |
| EmpJobCreate | `/employer/jobs/new` |
| EmpJobManage | `/employer/jobs/[jobId]` |
| EmpTalent | `/employer/talent` |
| EmpCandidate | talent candidate profile |
| EmpShortlist | shortlist |
| EmpPipeline | `/employer/jobs/[jobId]/pipeline` |
| EmpSchedule | `/employer/interviews` |
| EmpMessages | `/employer/messages` |
| EmpTeam | `/employer/team` |
| EmpRankFeedback | ranking feedback |
| SEmp* | web employer empty / verify states |

`design/inventory.json` marks these with `"surface": "web"` and `"mobile": false`.

### Expo routes that must never be registered

`employer/dashboard`, `employer/jobs`, `employer/pipeline`, `employer/talent`, `employer/interviews`, `employer/billing`, `employer/settings`, `employer/onboarding`, `employer/login`, `employer/register`, `employer/team`, `employer/analytics` — and any Emp* equivalents.

Isolation route **allowed**: `/employer-web` (gate only).

---

## 3. Candidate “employer” mentions on mobile (must remain)

| Location | Why |
|----------|-----|
| Profile / settings privacy | `discoverable_to_employers` → `/api/v1/employer/candidate/privacy` |
| Apply / applications copy | “Open employer form”, ATS honesty |
| Onboarding privacy hints | Visibility to employers |

These are **candidate** controls, not Emp* product screens.

---

## 4. Role selection

| Surface | Finding |
|---------|---------|
| Design employer TabBar set | Exists — **web only** |
| Expo role picker (candidate vs employer) | Absent (correct) |
| Expo welcome hiring link | → `/employer-web` gate |
| Employer credentials on mobile login | Probe → gate; never store employer session |

---

## 5. Web + backend (untouched)

Preserve all of `apps/web/src/app/employer/**`, `services/api/app/api/v1/employer.py`, employer models, migrations, tests, and data.

---

## 6. Regressions / dependencies

| Risk | Mitigation |
|------|------------|
| Agents build Emp* into Expo because frames are 390×844 | Cursor rule + README/handoff: Emp* = web only |
| Deleting design Emp* “to remove from mobile” | **Do not delete** — they are the web visual SoT |
| Removing candidate privacy because path contains `employer` | Keep privacy API usage |
| Dual-capability users | Candidate login wins when Candidate exists; else employer → gate |

---

## 7. Implementation scope (completed / follow-through)

1. Gate `/employer-web` + welcome CTA + onboarding credential probe.
2. Reject employer JWTs in mobile session.
3. Deep-link employer paths → gate.
4. Design rules: Emp* not Expo.
5. Inventory `surface: web` on Emp* / SEmp*.
6. Docs: IMPLEMENTATION + QA (corrected).

**Do not** delete Emp* design files or web employer routes.
