# Employer talent discovery

Passive search over **opt-in** candidates. Endpoint:

```http
GET /api/v1/employer/orgs/{org_id}/talent
```

Permission: `talent.search` (not granted to `readonly`). Implementation: `search_talent` in `services/api/app/api/v1/employer.py`.

## Opt-in and contact privacy

Candidates enter the pool only when:

```text
Candidate.discoverable_to_employers == true
AND Candidate.deleted_at IS NULL
```

Candidate control:

```http
PATCH /api/v1/employer/candidate/privacy
```

Body: `discoverable_to_employers`, optional `share_resume_on_apply`.

**Contact hidden in discovery responses**:

- No `email`, `phone`, `first`, `last`, photo, or nationality fields in talent cards
- Cards expose: `candidate_id`, skills, seniority, roles, cities, completeness, availability, explicit `work_authorization` / `right_to_work` **only as self-reported profile data** — never inferred

Response meta includes `opt_in_only: true`, `contact_hidden: true`.

## Search backend

| Field | Value |
| --- | --- |
| `search_backend` | `postgres_scan` |
| `typesense` | `false` in meta |
| Note in API | Typesense for talent **not** enabled without benchmark evidence |

Implementation loads up to **500** candidate rows from Postgres, filters in Python, then paginates.

**Classification**: postgres scan **IMPLEMENTED AND TESTED**; Typesense talent index **NOT IMPLEMENTED**.

## Query parameters

| Param | Purpose |
| --- | --- |
| `skills` | Comma-separated; case-insensitive intersection with profile skills |
| `seniority` | Substring match on derived seniority |
| `location` | Match preferred cities or `candidate.country` |
| `employment_type` | Match profile employment preferences |
| `industry` | Match profile industry fields |
| `job_id` | When set, attach fit scoring vs that org job |
| `limit` | 1–50 (default 20) |
| `offset` | 0–500 |
| `sort` | `fit` (default) or `completeness` |

If `job_id` belongs to another org → **404**.

## Fit explanation (not hire chance)

When `job_id` is provided:

- `fit_score` = `match_job_to_candidate(...).overall_score`
- `skills_matched`, `skills_missing`
- `explanation` object: `positives`, `concerns`, `limitations`, `algorithm`, explicit `note`: *“Fit is skill/role overlap — not a chance of being hired”*

Sorting by `fit` prefers rows with scores when present.

**Classification**: **IMPLEMENTED AND TESTED** — must not be marketed as hire probability.

## Rate limits

In-process limiter (`app/modules/rate_limit.py`); disabled when `HIREASIAN_DISABLE_RATE_LIMIT=1` (tests).

| Key | Limit | Window |
| --- | --- | --- |
| `employer_talent:{org_id}:{user.id}` | 60 | 60s |
| `employer_talent_ip:{client_ip}` | 120 | 60s |

Exceeded → **429** with detail string.

## Audit and analytics

- Audit action: `talent.searched` with filter snapshot and `result_count`
- Analytics event type: **`talent_search`** via `_track(..., "talent_search", {...})`
- Stored in `employer_analytics_events` (`EmployerAnalyticsEvent`)

Org analytics `GET .../analytics` aggregates `event_counts` including `talent_search`.

## Frontend

Route: `/employer/talent` — calls `searchTalent` with filters; should display meta `contact_hidden` / fit disclaimers when showing scores.

## Harvesting mitigations (current)

| Control | Status |
| --- | --- |
| Auth + RBAC | **IMPLEMENTED AND TESTED** |
| Per-user and per-IP rate limits | **IMPLEMENTED AND TESTED** |
| Pagination cap `limit<=50` | **IMPLEMENTED AND TESTED** |
| Audit on search | **IMPLEMENTED AND TESTED** |
| Dedicated anti-scrape / CAPTCHA | **NOT IMPLEMENTED** |

## Classification summary

| Item | Status |
| --- | --- |
| Opt-in discovery + hidden contact | **IMPLEMENTED AND TESTED** |
| Postgres scan + filters | **IMPLEMENTED AND TESTED** |
| `talent_search` analytics | **IMPLEMENTED AND TESTED** |
| Typesense talent | **NOT IMPLEMENTED** |
| Live export / CRM sync | **NOT IMPLEMENTED** |