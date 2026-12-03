# Marketplace funnel analytics

Date: 2026-12-02  
Implementation: `services/api/app/modules/marketplace/funnel.py`  
Ops API: `services/api/app/api/v1/marketplace.py`

## Principles

1. Every rate documents **numerator**, **denominator**, and **reporting period**.
2. Counts come from **`marketplace_events`** rows only — not from stub `capture()` logs.
3. **Inventory** is a separate endpoint (table scans) — not a conversion metric.
4. Compose baseline: **0 verified orgs, 0 employer-published jobs, 0 ATS rows** — expect sparse funnel counts until real traffic emits events post-migration.

## Auth

| Endpoint | Auth |
| --- | --- |
| `GET /api/v1/marketplace/funnels/candidate` | **Ops** — `X-Ops-Token` (`require_ops_auth`) |
| `GET /api/v1/marketplace/funnels/employer` | **Ops** |
| `GET /api/v1/marketplace/inventory` | **Ops** |
| `GET /api/v1/marketplace/taxonomy` | Public |

Query param `days` (1–365, default 30): rolling window `[now - days, now)` in UTC.

Response wrapper: `{"data": { ... }}`.

## Candidate funnel

`candidate_funnel(session, days)` — stages in order:

| Stage key | Event counted | Numerator | Denominator | `conversion_from_prior` | Notes |
| --- | --- | --- | --- | --- | --- |
| `registration` | `candidate_registered` | event count in period | `null` | `null` | Top of funnel |
| `onboarding` | `onboarding_completed` | event count | `candidate_registered` count | onboarded ÷ registered | |
| `profile_completion` | `profile_completed` | event count | `onboarding_completed` if &gt; 0 else `candidate_registered` | profiled ÷ denominator | |
| `job_discovery_detail` | `job_viewed` | event count | `candidate_registered` | viewed ÷ registered | **`job_viewed is not an application`** |
| `application_started` | `application_started` | event count | `job_viewed` if &gt; 0 else `candidate_registered` | started ÷ denominator | |
| `application_submitted` | `application_submitted` | event count | `application_started` if &gt; 0 else `candidate_registered` | submitted ÷ denominator | |

**Definition — stage count:** `COUNT(*)` from `marketplace_events` where `event_name` matches and `occurred_at ∈ [period_start, period_end)`.

**Definition — conversion:** `null` if denominator ≤ 0; else `round(numerator / denominator, 4)`.

Optional org filter: not applied on candidate funnel (global counts).

## Employer funnel

`employer_funnel(session, days)`:

| Stage key | Event | Numerator | Denominator | Notes |
| --- | --- | --- | --- | --- |
| `registration` | `employer_registered` | count | `null` | |
| `organization_creation` | `organization_created` | count | registered | |
| `verification` | `organization_verified` | count | `organization_created` if &gt; 0 else registered | **Domain alone never verifies** |
| `first_job_published` | `job_published` | count | `organization_verified` if &gt; 0 else `organization_created` | Unverified publish → `pending_review`, no `job_published` event |
| `first_applicant` | `applicant_received` | count | `job_published` | |
| `first_shortlist` | `candidate_shortlisted` | count | `applicant_received` | **Shortlist is not an interview** |
| `first_interview` | `interview_scheduled` | count | `candidate_shortlisted` if &gt; 0 else `applicant_received` | Interview ≠ offer |
| `first_hire` | `candidate_hired` | count | `interview_scheduled` if &gt; 0 else `applicant_received` | Offer is not counted as hire |

## Live inventory (`GET /marketplace/inventory`)

Point-in-time **table scans** — documented fields from `live_inventory()`:

| Metric key | Definition |
| --- | --- |
| `candidates_registered` | `COUNT(*)` candidates |
| `candidates_active` | `deleted_at IS NULL` |
| `candidates_discoverable` | `discoverable_to_employers = true` AND active |
| `candidates_resume_ready` | `resume_status = 'ready'` AND active |
| `jobs_sourced_active` | `ownership = 'sourced' AND is_active` |
| `jobs_employer_published` | `ownership = 'employer' AND posting_status = 'published' AND is_active` |
| `orgs_verified` | `verification_status = 'verified'` |
| `ats_applications` | total ATS rows |
| `ats_interviews` | `stage = 'interview'` |
| `ats_hires` | `stage = 'hired'` |
| `orgs_with_applicants` | `COUNT(DISTINCT organization_id)` on ATS |

**Compose baseline (2026-12-02):** ~20 candidates, **0 discoverable**, 1614 sourced jobs, **0** employer-published jobs, **0** verified orgs, **0** ATS interviews/hires. See baseline audit.

Response includes `note`: inventory is not fabricated traction.

## Example ops calls

```bash
export OPS="X-Ops-Token: $HIREASIAN_OPS_TOKEN"

curl -s -H "$OPS" "http://localhost:8000/api/v1/marketplace/inventory"
curl -s -H "$OPS" "http://localhost:8000/api/v1/marketplace/funnels/candidate?days=30"
curl -s -H "$OPS" "http://localhost:8000/api/v1/marketplace/funnels/employer?days=30"
```

## What this does not measure

| Gap | Status |
| --- | --- |
| Pre-migration historical funnel | **NOT BACKFILLED** |
| Production traffic | **UNKNOWN** — no prod DB in baseline |
| Email-driven conversion | **BLOCKED** without Resend key |
| Job views while logged out | No `job_viewed` (auth-gated emit) |
| PostHog product analytics | Stub `capture()` only |