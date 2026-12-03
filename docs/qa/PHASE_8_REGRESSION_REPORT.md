# Phase 8 Regression Report — Employer Marketplace

Date: 2026-12-02

## 1. Employer account functionality

Register/login employer users; create org as owner; multi-org membership via invites; audit logs.

## 2. Organization & role model

Roles: owner, admin, recruiter, hiring_manager, readonly. RBAC matrix enforced. Isolation tested (cross-org 403).

## 3. Job posting lifecycle

draft → publish (pending_review if unverified org; published if verified) → pause/close/archive/duplicate.  
`ownership=employer` vs `sourced` ingest preserved. Public candidate list hides non-published employer jobs.

## 4. ATS workflow

Apply → stage history → shortlist/reject/notes/tags. Fit snapshot at apply.

## 5. Candidate privacy model

`discoverable_to_employers` default **false**. Talent search opt-in only. Contact hidden on discovery. Resume unlock via apply preference.

## 6. Candidate discovery

Filters: skills, seniority, location; optional job_id for fit explanation. No protected attributes.

## 7. AI recruiter capabilities

JD draft, shortlist, fit, resume summary, interview Qs, compare — advisory + evidence. Agents inactive by default.

## 8. Analytics

Aggregated event + pipeline rates; no individual browsing exposure.

## 9. Messaging

In-app/email queue; `delivery_status=queued` without provider confirmation.

## 10. Agent readiness

Credential model, permissions, human approval flag, rate limit, revoke, audit.

## 11. Security results

- Org isolation ✓  
- Candidate/employer token separation ✓  
- Unverified listings not auto-published ✓  
- Opt-in talent ✓  
- No invented candidate claims in assistant ✓  

## 12. Test results

| Suite | Result |
| --- | ---: |
| API | **83 passed** (was 75) |
| Ingestion | **33 passed** |

New: `tests/test_employer_platform.py` (8 cases).

## 13. Remaining blockers

1. No employer web/mobile UI yet (API + design only)
2. Manual org verification (no admin UI workflow)
3. No live email ESP — messages stay queued
4. No Typesense talent index (Postgres filter)
5. No live LLM for recruiter assistant
6. Interview scheduling is stage-level only (no calendar provider)
7. Ops `/ops/*` still unauthenticated (pre-existing)
8. Agent API keys not yet usable for automated actions (intentionally dormant)
