# Employer job management

Employer-owned jobs are created and managed under **`/api/v1/employer/orgs/{org_id}/jobs`**. Implementation: `services/api/app/api/v1/employer.py`. Candidate-facing apply: `POST /api/v1/employer/apply/{job_id}`.

## Ownership: `employer` vs `sourced`

| `Job.ownership` | Employer API | Notes |
| --- | --- | --- |
| `employer` | Full CRUD + lifecycle | `organization_id` set; `source` typically `hireasian` |
| `sourced` | **Not listed or mutated** by employer routes | Ingested/marketplace jobs; candidate discovery unchanged |

Employer list filter:

```text
Job.organization_id == org_id AND Job.ownership == "employer"
```

Mutations return **404** if the job is missing, wrong org, or not `ownership=employer`.

**Classification**: separation **IMPLEMENTED AND TESTED** (`test_phase9_employer.py` + employer platform tests).

## Posting lifecycle

Action endpoint (requires `jobs.publish` unless duplicate also needs `jobs.write`):

```http
POST /api/v1/employer/orgs/{org_id}/jobs/{job_id}/{action}
```

| Action | Permission | Effect (summary) |
| --- | --- | --- |
| `publish` | `jobs.publish` | See verification gate below |
| `pause` | `jobs.publish` | `posting_status=paused`, `is_active=false`, removed from search index |
| `close` | `jobs.publish` | `closed`, `closed_at` set, removed from index |
| `archive` | `jobs.publish` | `archived`, removed from index |
| `reopen` | `jobs.publish` | Only from `paused` or `closed`; re-publish if org verified |
| `duplicate` | `jobs.write` + `jobs.publish` path | New draft job `(copy)` title |

Published verified jobs call `upsert_job(job)` (Typesense for **job search**, not talent). Paused/closed/archive call `remove_job(job.id)`.

### Verification gate (publish / reopen)

| `Organization.verification_status` | On `publish` / `reopen` |
| --- | --- |
| `verified` | `posting_status=published`, `is_active=true`, indexed |
| Not `verified` | `posting_status=pending_review`, `is_active=false` — **not** auto-published |

Ops can set verification: `POST /api/v1/ops/organizations/{org_id}/verify?status_value=verified` (requires `X-Ops-Token`).

Employer self-service: `POST /api/v1/employer/orgs/{org_id}/verification-request` (does not auto-verify).

**Classification**: lifecycle + reopen **IMPLEMENTED AND TESTED**; automated verification **NOT IMPLEMENTED** (manual ops only).

### Publish validation

`publish` returns **422** if title is missing or both `description_text` and `responsibilities` are empty.

## Create and update

| Method | Path | Permission |
| --- | --- | --- |
| `POST` | `/orgs/{org_id}/jobs` | `jobs.write` |
| `PATCH` | `/orgs/{org_id}/jobs/{job_id}` | `jobs.write` |
| `GET` | `/orgs/{org_id}/jobs` | `jobs.read` |

New jobs start as:

- `ownership=employer`, `posting_status=draft`, `is_active=false`, `status=draft`
- `company_*` fields copied from organization
- Default `apply_url`: `https://hireasian.app/jobs/{id}` unless overridden

Patch updates whitelisted fields only; recomputes `content_hash`; re-indexes if already active.

## Request body fields (`JobCreateIn`)

| Field | Constraints / notes |
| --- | --- |
| `title` | Required, 2–512 chars |
| `description_text` | Optional text |
| `responsibilities`, `qualifications`, `skills`, `preferred_skills`, `benefits` | Optional string lists |
| `employment_type`, `seniority`, `experience_level` | Optional strings |
| `location`, `city`, `workplace_type`, `remote_scope` | Optional |
| `country_code` | Uppercased when set |
| `eligible_countries` | Optional list |
| `salary_min`, `salary_max`, `salary_currency` | Optional; currency uppercased |
| `application_method` | Default `hireasian` |
| `apply_url` | Optional |
| `closing_date` | Optional datetime |

## Response shape (`_job_employer_out`)

Includes: `id`, `title`, `company_name`, `ownership`, `posting_status`, `is_active`, location/workplace fields, skills/salary blocks, `description_text`, lists, `application_method`, `apply_url`, `closing_date`, `organization_id`, `source`.

## Audit and analytics

- Audit: `job.created`, `job.updated`, `job.{action}`, `job.duplicated` via `write_audit`.
- Analytics: `_track(..., f"job_{action}", ...)` on lifecycle (except duplicate early return).

## Frontend mapping

| UI | API |
| --- | --- |
| Jobs list / detail | `listJobs`, `getJobById`, `updateJob` |
| New job | `createJob` |
| Publish / pause / etc. | `jobAction(jobId, action)` |

Labels: `postingStatusLabel` in `apps/web/src/lib/employer-labels.ts`.

## Classification summary

| Item | Status |
| --- | --- |
| Employer-only job scope | **IMPLEMENTED AND TESTED** |
| Lifecycle actions incl. duplicate/reopen | **IMPLEMENTED AND TESTED** |
| Verification-gated publish | **IMPLEMENTED AND TESTED** |
| Sourced job conversion | **NOT IMPLEMENTED** (by design) |
| Typesense index on publish | **IMPLEMENTED BUT NOT LIVE-VERIFIED** in default docker (depends on `TYPESENSE_ENABLED`) |