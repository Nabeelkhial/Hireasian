# Employer Platform

Phase 8 turns HireAsian into a two-sided marketplace: candidate products stay intact; employers get org-scoped accounts, owned jobs, ATS, opt-in talent search, recruiter AI, analytics, messaging, and agent readiness.

## Ownership boundary

| Kind | `Job.ownership` | Visibility |
| --- | --- | --- |
| Ingested ATS listings | `sourced` | Candidate marketplace when `is_active` |
| HireAsian employer posts | `employer` | Candidate feed only when `posting_status=published` and `is_active` |

Scraped jobs are **never** treated as employer-owned. Email domain ≠ verification.

## API surface (`/api/v1/employer/...`)

- Auth: `POST /auth/register`, `/auth/login`, `GET /me`
- Orgs: get/patch, verification-request, invites, members, revoke, audit
- Jobs: CRUD + `publish|pause|close|archive|duplicate`
- ATS: applicants, stage, notes, tags; candidate `POST /apply/{job_id}`
- Talent: `GET /orgs/{id}/talent` (opt-in only)
- Privacy: `PATCH /candidate/privacy` (candidate JWT)
- Assistant: `POST /orgs/{id}/assistant`
- Analytics: `GET /orgs/{id}/analytics`
- Messages: send/list (delivery never claimed without provider id)
- Agents: create (inactive) / revoke

## Migration

`20261202_0013_employer_platform` — orgs, memberships, ATS, messages, analytics, job ownership columns, candidate discoverability flags.
