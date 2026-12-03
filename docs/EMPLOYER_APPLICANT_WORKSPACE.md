# Employer applicant workspace (ATS)

Org-scoped applicant tracking for **employer-owned jobs**. Models: `services/api/app/models/ats.py`. API: `services/api/app/api/v1/employer.py`.

## Pipeline stages

Canonical stages (`ATS_STAGES`):

| Stage | UI label (web) |
| --- | --- |
| `applied` | Applied |
| `under_review` | **Reviewing** (`stageLabel` maps alias) |
| `shortlisted` | Shortlisted |
| `interview` | Interview |
| `assessment` | Assessment |
| `offer` | Offer |
| `hired` | Hired |
| `rejected` | Rejected |
| `withdrawn` | Withdrawn |

API alias: request body may send `reviewing` → stored as `under_review` (`_STAGE_ALIASES`).

**No autonomous stage changes** — only authenticated employer users with permissions via `PATCH .../stage`.

## How applications are created

`POST /api/v1/employer/apply/{job_id}` (candidate JWT):

- Job must be `ownership=employer`, `posting_status=published`, `is_active=true`
- Initial stage `applied`
- `resume_unlocked` = `candidate.share_resume_on_apply` (boolean, candidate-controlled)
- `fit_snapshot` from `match_job_to_candidate` at apply time
- Idempotent: returns existing row if already applied

## API surface

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| `GET` | `/orgs/{org_id}/jobs/{job_id}/applicants` | `ats.read` | List by job; optional `stage`, `q` |
| `GET` | `/orgs/{org_id}/ats/{ats_id}` | `ats.read` | Detail + stage history |
| `GET` | `/orgs/{org_id}/ats/{ats_id}/resume` | `ats.read` | Resume payload **only if** `resume_unlocked` |
| `PATCH` | `/orgs/{org_id}/ats/{ats_id}/stage` | `ats.write`; `ats.reject` for `rejected` | Human stage change + history row |
| `POST` | `/orgs/{org_id}/ats/{ats_id}/notes` | `ats.write` | Append recruiter note |
| `POST` | `/orgs/{org_id}/ats/{ats_id}/tags` | `ats.write` | Replace tags (max 20) |

### List / detail privacy

- **Default list/detail without unlock**: `candidate_summary` only — seniority, skills, roles, completeness. **No name/email/phone.**
- **When `resume_unlocked`**: detail (`GET /ats/{id}`) may include `candidate` with name, email, `resume_status`.
- **Resume preview route**: full `resume_facts`, `resume_document`, `profile` when unlocked; writes audit `ats.resume_viewed`. **403** when locked.

Notes POST returns `_ats_out` with `include_contact=bool(row.resume_unlocked)` — contact not leaked when locked.

## Org isolation

Every `AtsApplication` has `organization_id`. Handlers compare `row.organization_id == org_id`:

- Wrong org membership → **403** (`require_membership`)
- Valid membership but wrong org id on row → **404**

Cross-org read blocked in tests (`test_cross_org_ats_and_resume_privacy`).

## Kanban and table UI

Route: `/employer/jobs/[jobId]/pipeline` (`pipeline/page.tsx`).

| Mode | Behavior |
| --- | --- |
| Kanban | Columns per `ATS_STAGES`; cards per applicant; actions move stage |
| Table | Tabular view of same data |

Both call `updateAtsStage` → API `PATCH .../stage`. Errors surface inline or via `ErrorState` on empty load.

Per-applicant drill-down: `/employer/ats/[atsId]` — stage select, notes, tags, fit badge, resume lock badge.

**Gap (documented honestly)**: review page loads via `findAtsApplication` (scans job applicant lists). It does **not** yet call `getAtsDetail` or `previewAtsResume`, so unlocked contact/resume document may not appear in UI even when API allows. **IMPLEMENTED BUT NOT LIVE-VERIFIED** for full resume preview UX.

## Notes and tags

- **Notes**: JSON array on `AtsApplication.notes` with `id`, `text`, `author_id`, `at` (ISO timestamp).
- **Tags**: string list on row; set via POST body `tags`.

## Fit snapshot

Stored at apply; shown in UI as “Fit N — match score, not hire probability”. Not recalculated on every stage change unless assistant/tasks recompute.

## RBAC highlights

| Role | Read ATS | Write stage | Reject |
| --- | --- | --- | --- |
| `readonly` | Yes | **No** | **No** |
| `hiring_manager` | Yes | Yes | Yes |
| `recruiter`, `admin`, `owner` | Yes | Yes | Yes |

Verified: `readonly` cannot PATCH stage (`test_stage_alias_reviewing_and_readonly`).

## Audit and analytics

- Audit: `ats.stage_changed`, `ats.note_added`, `ats.resume_viewed`
- Analytics events: `ats_stage_{stage}`, `application_received`

## Classification

| Item | Status |
| --- | --- |
| Stages + alias + history | **IMPLEMENTED AND TESTED** |
| Resume gate + audit | **IMPLEMENTED AND TESTED** |
| Kanban/table + stage UI | **IMPLEMENTED AND TESTED** (against API) |
| Resume preview UI | **IMPLEMENTED BUT NOT LIVE-VERIFIED** |
| Auto-reject / AI stage moves | **NOT IMPLEMENTED** (by design) |