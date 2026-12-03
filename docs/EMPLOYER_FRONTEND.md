# Employer web frontend (`apps/web`)

Phase 9 employer experience lives under the Next.js App Router at **`/employer/*`**. This document describes routing, auth, API wiring, design tokens, and data-state patterns. It does not imply production deployment or live third-party integrations.

## Stack and API base

| Item | Value |
| --- | --- |
| App | `apps/web` (Next.js App Router) |
| API prefix | `{NEXT_PUBLIC_API_URL}/api/v1/employer` |
| Default API host (dev) | `http://localhost:8000` when `NEXT_PUBLIC_API_URL` is unset |
| Client helper | `apps/web/src/lib/employer-api.ts` (`employerFetch`) |

`employerFetch` sends `Authorization: Bearer <token>` when a session exists and throws `EmployerApiError` on non-OK responses (401 surfaces as “Session expired”).

## Authentication and session

| Key | Storage | Purpose |
| --- | --- | --- |
| `ha_employer_token` | `localStorage` | Employer JWT from register/login |
| `ha_employer_org_id` | `localStorage` | Active organization id |

Implementation: `apps/web/src/lib/employer-auth.ts`.

- **`persistAuth`**: after login/register, stores token and sets org id to the first organization in the payload.
- **`logoutEmployer`**: clears keys and redirects to `/employer/login`.
- **Gate**: `EmployerAuthGate` wraps all `/employer` routes in `layout.tsx`.

### Public vs protected routes

**Public** (no shell, no session required):

- `/employer/login`
- `/employer/register`

**Protected** (token required; unauthenticated users redirect to login with `?next=`):

- All other `/employer/*` paths

**Onboarding exception**: `/employer/onboarding` is protected by token but renders **without** `EmployerShell` (full-page onboarding).

### Session provider

`EmployerSessionProvider` loads `GET /api/v1/employer/me`, exposes `user`, `organizations`, `orgId`, `org`, `setOrgId`, `signOut`, `loading`, and `error`. Org switching updates `ha_employer_org_id`.

## Design tokens and typography

- Tokens: `design/tokens/tokens.css` imported from `apps/web/src/app/globals.css` (CSS variables such as `--color-paper`, `--color-ink`, `--color-jade`, `--radius-card`, `--size-touch`, `--fontSize-body`, `--font-display`, `--font-body`).
- Package: `@hireasian/tokens` (workspace) — same token source; employer UI uses **inline `var(--*)` references**, not hard-coded hex.
- Headings/numbers: `fontFamily: var(--font-display)` (Space Grotesk). Body: Inter via `--font-body`.
- Touch targets: `min-h-[var(--size-touch)]` on primary controls.
- Motion: loading pulse respects `motion-reduce:animate-none` on spinner elements.

Employer layout background: `var(--color-paper)` with ink text (`employer/layout.tsx`).

## Shell navigation

`EmployerShell` primary nav:

| Route | Label |
| --- | --- |
| `/employer` | Overview |
| `/employer/jobs` | Jobs |
| `/employer/talent` | Talent |
| `/employer/assistant` | Assistant |

Secondary (“more”): Team, Settings, Notifications, Billing.

Verification badge on org name uses `verificationLabel` / `verificationBadgeVariant` from `employer-labels.ts`.

## Page inventory

| Route | File | Role |
| --- | --- | --- |
| `/employer` | `app/employer/page.tsx` | Dashboard — jobs, applicant counts, verification CTA, recent activity |
| `/employer/login` | `app/employer/login/page.tsx` | Sign in |
| `/employer/register` | `app/employer/register/page.tsx` | Sign up + org bootstrap |
| `/employer/onboarding` | `app/employer/onboarding/page.tsx` | Post-signup org profile |
| `/employer/jobs` | `app/employer/jobs/page.tsx` | Job list |
| `/employer/jobs/new` | `app/employer/jobs/new/page.tsx` | Create job |
| `/employer/jobs/[jobId]` | `app/employer/jobs/[jobId]/page.tsx` | Job detail + lifecycle actions |
| `/employer/jobs/[jobId]/pipeline` | `app/employer/jobs/[jobId]/pipeline/page.tsx` | ATS kanban/table |
| `/employer/ats/[atsId]` | `app/employer/ats/[atsId]/page.tsx` | Single applicant review |
| `/employer/talent` | `app/employer/talent/page.tsx` | Talent discovery |
| `/employer/assistant` | `app/employer/assistant/page.tsx` | Recruiter AI tasks |
| `/employer/team` | `app/employer/team/page.tsx` | Members + invites |
| `/employer/settings` | `app/employer/settings/page.tsx` | Org settings |
| `/employer/notifications` | `app/employer/notifications/page.tsx` | Placeholder notifications |
| `/employer/billing` | `app/employer/billing/page.tsx` | Billing placeholder |

Shared UI: `components/employer/ui/{Button,Badge,Input}.tsx`, `PageHeader`, `JobFormFields`, `EmployerLogo`.

## Loading, empty, and error states

`components/employer/ui/DataStates.tsx`:

| Component | Use |
| --- | --- |
| `LoadingBlock` | Full-section loading; `role="status"`, `aria-live="polite"` |
| `EmptyState` | Title, description, optional action |
| `ErrorState` | Alert surface + optional “Try again” (`Button` secondary) |

Data screens (dashboard, jobs, pipeline, talent, team, etc.) typically:

1. Show `LoadingBlock` while fetching.
2. Show `ErrorState` with `onRetry` when the initial load fails and there is no cached data.
3. Show `EmptyState` when the API returns an empty list (copy explains next step).

Auth gate uses `LoadingBlock` for “Redirecting to sign in…” and “Loading your workspace…”.

## Fit score copy

Pipeline and ATS pages label fit as **match score, not hire probability** (aligned with design rules).

## Classification (frontend scope)

| Area | Status |
| --- | --- |
| Auth + shell + core routes | **IMPLEMENTED AND TESTED** (API-backed; see regression report) |
| Billing / notifications placeholders | **IMPLEMENTED BUT NOT LIVE-VERIFIED** (UI only) |
| Resume document preview in UI | **IMPLEMENTED BUT NOT LIVE-VERIFIED** — API client has `previewAtsResume`; review page uses list-derived data and does not call resume preview yet |
| Live email from UI | **BLOCKED** — invites show API `email_delivery.status` |
| Live LLM in assistant UI | **BLOCKED** without `OPENAI_API_KEY` — assistant still returns offline/deterministic answers |

## Local run (web + API)

```bash
# From repo root — API (includes employer routes)
docker compose --env-file .env.docker up -d --build

# Web (optional profile)
docker compose --profile web --env-file .env.docker up -d --build
```

Set `NEXT_PUBLIC_API_URL` to the API origin when the web app is not on localhost defaults.