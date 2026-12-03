# Employer Platform Audit (Phase 8.1)

Date: 2026-12-02

## Verdict

HireAsian runtime is **candidate-operated**. There is **no** employer auth, organization tenant, native job ownership, ATS, talent search, or recruiter messaging in production code. Employer/admin UX exists in **design only** (`design/screens/4-employer`, `5-admin`).

Scraped/ingested jobs linked via `company_boards` are **not** employer-owned HireAsian postings.

## What exists (reuse)

| Asset | Path | Reuse |
| --- | --- | --- |
| Candidate JWT + bcrypt | `app/auth.py` | Pattern for employer JWT (`typ=employer`) |
| Canonical `Job` | `app/models/job.py` | Extend with `organization_id` + ownership — do not conflate with ATS ingest |
| `CompanyBoard` | ingestion registry only | Optional link; never proof of org ownership |
| Applications | `app/models/application.py` | Candidate apply flow; ATS pipeline is a **separate** org-scoped record |
| match-1.0 | `modules/matching/engine.py` | Employer candidate↔job explanations |
| Intelligence scrub | `modules/profile/facts.py` | Employer discovery must use scrubbed views |
| Outbox / worker | `platform/outbox*` | Notifications / index side effects |
| Ops ingestion | `api/v1/admin_ops.py` | Keep; still needs admin auth later |
| Typesense jobs_v3 | job search for candidates | Template for future talent index (Postgres filter first in Phase 8) |
| Design handoff | `design/screens/4-employer` | UX source of truth |

## Gaps (build in Phase 8)

1. `EmployerUser` + `Organization` + memberships/roles/invites/audit logs
2. Employer-owned job lifecycle (draft→publish) distinct from `source=greenhouse|…`
3. Org-scoped ATS pipeline + stage history
4. Candidate opt-in discoverability + scrubbed talent search
5. Recruiter AI assistant (deterministic/gateway)
6. Employer analytics aggregates
7. Messaging + delivery status (no false “delivered”)
8. Agent identity/permissions interface (no autonomous hire)

## Non-negotiables preserved

- Candidate API contracts unchanged for existing routes
- Scraped jobs remain `ownership=sourced`
- No private candidate data without opt-in / application authorization
- Email domain ≠ company ownership proof
- No autonomous AI rejection/hiring
