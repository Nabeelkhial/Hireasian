# Mobile employer removal — implementation report

**Date:** 2026-03-12  
**Scope:** `apps/mobile` only  
**Prerequisite:** [MOBILE_EMPLOYER_REMOVAL_AUDIT.md](./MOBILE_EMPLOYER_REMOVAL_AUDIT.md)

---

## Summary

**Correction:** Employer login and Emp* screens **are** in the product — as phone-framed design (`design/screens/4-employer/*`) and as the **web** recruiter app. They were never registered as Expo RN routes.

Implementation:

- Locked Expo as **candidate-only** (no Emp* routes).
- Added `/employer-web` gate for hiring teams / employer credentials.
- Reject employer JWTs; probe employer login without converting roles.
- Redirect employer-shaped deep links via `+not-found`.
- Updated design rules / handoff / inventory: Emp* = **web surface**, not Expo.
- Preserved web employer UX and backend APIs/models/data (including Emp* design files).

---

## Screens and routes removed from Expo

| Item | Result |
|------|--------|
| EmpOnboard / EmpDashboard / Emp* product routes in Expo | **Never registered** — blocked going forward via rules + inventory `mobile: false` |
| Employer TabBar set in Expo | **Not mounted** (design TabBar employer set is web-only) |
| Design Emp* HTML/PNG | **Preserved** (web visual SoT — not deleted) |

## Screens and routes added

| Route | Purpose |
|-------|---------|
| `/employer-web` | Friendly gate: employers use the HireAsian web app |
| Welcome link | “Hiring? Manage roles on the web” → `/employer-web` |

## Components removed

No orphaned Expo employer components existed. Design Emp* sources and web `components/employer/*` were **not** removed.

## Shared / candidate components preserved

- Design system: `LogoMark`, `Button`, tokens, BrandLoader, motion helpers
- Candidate privacy: profile/settings “Visible to employers” + `/api/v1/employer/candidate/privacy`
- Job/apply copy referencing employers (assisted apply honesty)
- All candidate tabs and flows listed in the audit inventory

## Navigation / session isolation

| Change | File(s) |
|--------|---------|
| Gate screen | `apps/mobile/app/employer-web.tsx` |
| Stack registration | `apps/mobile/app/_layout.tsx` |
| Deep-link redirect | `apps/mobile/app/+not-found.tsx` |
| Welcome CTA | `apps/mobile/app/welcome.tsx` |
| Onboarding employer detect | `apps/mobile/app/onboarding/[step].tsx` |
| Reject employer JWT | `apps/mobile/stores/session.ts` |
| JWT typ helpers | `apps/mobile/lib/auth/jwt-payload.ts` |
| Gate / probe helpers | `apps/mobile/lib/auth/employer-gate.ts` |
| Route inventory + forbidden prefixes | `apps/mobile/lib/navigation/mobile-routes.ts` |

### Auth behaviour

1. Candidate register/login continues via `/api/v1/auth/*`.
2. If candidate login fails and `/api/v1/employer/auth/login` succeeds → navigate to `/employer-web`; **do not** call `setSession` with the employer token.
3. If a stored access token has `typ: "employer"` → clear secure storage, set `pendingEmployerGate`, route to `/employer-web`.
4. Dual-capability emails: if a **Candidate** account exists, candidate login still succeeds; roles are not rewritten.

## Backend confirmation (untouched)

- `services/api/app/api/v1/employer.py` — present, not modified in this initiative
- `services/api/app/models/employer.py` — present
- `mint_employer_access_token` / `get_current_employer_user` — unchanged
- No migrations dropped; no employer tables or records deleted
- Candidate privacy endpoint under employer router remains available to mobile

## Web confirmation (untouched)

`apps/web/src/app/employer/**` remains complete:

login, register, onboarding, dashboard, jobs, pipeline, talent, interviews, messages, assistant, team, billing, settings, notifications, invites, ATS

`git diff` against employer web/API paths for this work: **no changes**.

## Tests

| Suite | Result |
|-------|--------|
| `apps/mobile` Vitest (`npm test`) | **57 passed** |
| `uv run pytest tests/test_employer_platform.py tests/test_phase9_employer.py` | **16 passed** |
| Mobile `tsc --noEmit` | **pass** |

New isolation tests:

- `lib/auth/jwt-payload.test.ts`
- `lib/auth/employer-gate.test.ts`
- `lib/navigation/mobile-routes.test.ts` (includes filesystem scan for employer product screens)

## Files changed (this initiative)

**Docs / design surface split**

- `docs/operations/MOBILE_EMPLOYER_REMOVAL_AUDIT.md` (corrected)
- `docs/operations/MOBILE_EMPLOYER_REMOVAL_IMPLEMENTATION.md`
- `docs/operations/MOBILE_EMPLOYER_REMOVAL_QA.md`
- `design/README.md`, `design/handoff.md`, `design/inventory.json` (`surface: web` on Emp*)
- `.cursor/rules/hireasian-design.mdc` (never implement Emp* in Expo)

**Mobile**

- `apps/mobile/app/employer-web.tsx` (new)
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/app/+not-found.tsx`
- `apps/mobile/app/welcome.tsx`
- `apps/mobile/app/onboarding/[step].tsx`
- `apps/mobile/stores/session.ts`
- `apps/mobile/lib/auth/jwt-payload.ts` (+ test)
- `apps/mobile/lib/auth/employer-gate.ts` (+ test)
- `apps/mobile/lib/navigation/mobile-routes.ts` (+ test)

## Intentionally not changed

- Match-1.0 scoring
- Resume Intelligence logic
- Assisted-apply / consent behaviour
- Employer DB schema, records, permissions
- Web employer frontend
- Production deployments / new dependencies (none added)

## Remaining notes

- Manual E2E with a live employer account against a running API is recommended in QA for the probe path.
- Web employer Playwright/browser UAT not re-run in this pass; code inspection + employer API tests cover non-regression of backend/web assets.
