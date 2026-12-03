# Mobile employer removal — QA report

**Date:** 2026-03-12  
**Build under test:** local workspace  
**Related:** [AUDIT](./MOBILE_EMPLOYER_REMOVAL_AUDIT.md) · [IMPLEMENTATION](./MOBILE_EMPLOYER_REMOVAL_IMPLEMENTATION.md)

---

## Verdict

**Pass for automated isolation + candidate unit regression + employer API non-regression.**

**Clarification:** Employer login/screens exist in **design (Emp*)** and **web**. Expo does not register them; isolation + design rules prevent shipping Emp* inside the mobile app. Backend employer tests still pass. Web employer tree was not removed.

---

## Candidate mobile regression (automated)

| Area | Evidence | Status |
|------|----------|--------|
| Onboarding validation | `lib/onboarding/validation.test.ts` | Pass |
| Countries / deck / applications tracker | existing Vitest suites | Pass |
| Resume Intelligence helpers | `lib/resume/intelligence.test.ts` | Pass |
| Job resume analysis / tailor | existing Vitest suites | Pass |
| Auth refresh | `lib/auth-refresh.test.ts` | Pass |
| Billing honesty | `lib/billing/honesty.test.ts` | Pass |
| Career / interview helpers | existing Vitest suites | Pass |
| Full mobile suite | `cd apps/mobile && npm test` → **57 passed** | Pass |
| Typecheck | `npx tsc --noEmit` | Pass |

### Manual checklist (candidate journey — recommended on device)

- [ ] Candidate signup / login
- [ ] Onboarding → resume → Discover swipe
- [ ] Job details → apply prepare / assisted
- [ ] Applications tracker
- [ ] Settings privacy toggles (“Visible to employers”)
- [ ] Paywall / notifications deep links still open candidate screens
- [ ] Back navigation from gate “Continue as a candidate” → welcome

---

## Employer isolation tests

| Check | Method | Status |
|-------|--------|--------|
| No Emp* / employer product screens under `apps/mobile/app` (design Emp* remain on disk for web) | `mobile-routes.test.ts` filesystem scan | Pass |
| Design inventory Emp* marked `surface: web` / `mobile: false` | `design/inventory.json` | Pass |
| Cursor/design rules forbid Emp* in Expo | `.cursor/rules/hireasian-design.mdc`, `design/README.md` | Pass |
| Forbidden prefixes absent from inventory | `mobile-routes.test.ts` | Pass |
| JWT `typ: employer` detection | `jwt-payload.test.ts` | Pass |
| Employer deep-link paths detected; `/employer-web` excluded | `employer-gate.test.ts` | Pass |
| Failed candidate login + successful employer probe → `{ kind: "employer" }` | `employer-gate.test.ts` | Pass |
| Employer token never treated as candidate success | same | Pass |
| Gate route registered in Stack | code review `_layout.tsx` | Pass |
| Welcome hiring link → `/employer-web` | code review `welcome.tsx` | Pass |
| `+not-found` redirects employer-shaped paths | code review | Pass |
| Session rejects employer JWT on hydrate / setSession | code review `session.ts` | Pass |

### Manual isolation (recommended)

- [ ] Sign in with employer-only credentials on mobile → lands on `/employer-web`
- [ ] Open `mobile://employer/jobs` (or Expo Linking equivalent) → gate / not-found → web message
- [ ] Confirm no employer tab appears in tab bar
- [ ] Dual account (same email candidate + employer): candidate password still reaches candidate home

---

## Web regression

| Check | Status |
|-------|--------|
| `apps/web/src/app/employer/**` present (login, jobs, pipeline, talent, interviews, billing, …) | Pass (inventory) |
| Diff on employer web paths for this initiative | **No changes** |
| Full Playwright employer UAT | Not re-executed this pass — blocked only by time; no code edits to web employer |

Manual web smoke (recommended):

- [ ] Employer login
- [ ] Dashboard
- [ ] Job create / edit
- [ ] Candidate discovery / pipeline / interviews

---

## Backend regression

| Suite | Command | Result |
|-------|---------|--------|
| Employer platform | `uv run pytest tests/test_employer_platform.py tests/test_phase9_employer.py -q` | **16 passed** |
| Employer API module present | `services/api/app/api/v1/employer.py` | Intact |
| Employer models present | `services/api/app/models/employer.py` | Intact |
| Migrations / data drops | None performed | N/A Pass |

---

## Acceptance criteria mapping

| Criterion | Status |
|-----------|--------|
| Mobile is polished candidate-only | Pass — candidate nav intact; gate for employers |
| Web remains candidate + employer | Pass — employer web untouched |
| Backend supports both; employer data preserved | Pass — API tests green; no DB drops |
| Employer login on mobile shows friendly web message | Pass — `/employer-web` + probe path |
| No silent role conversion | Pass — probe discards employer token |
| Match-1.0 / RI / consent unchanged | Pass — out of edit set |

---

## Remaining issues / blockers

1. **Manual device E2E** for employer probe + deep links not run in CI this pass.
2. **Web Playwright employer suite** not re-run; reliance on “no file changes” + API tests.
3. Onboarding still uses the shared dev password path for register/login — employer detection is wired on that failure path; a future dedicated login screen should reuse `attemptCandidateLoginOrDetectEmployer`.

None of the above block the architectural acceptance that mobile has no employer product surface and backend/web employer capability remains.

---

## Sign-off

| Role | Result |
|------|--------|
| Automated mobile isolation | Pass |
| Automated candidate unit suite | Pass |
| Employer API non-regression | Pass |
| Production deploy | **Not performed** (per constraints) |
