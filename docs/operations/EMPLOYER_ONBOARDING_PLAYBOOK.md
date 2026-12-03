# Employer onboarding playbook (concierge)

**Date:** 2026-12-02  
**Scope:** Up to **10 real organizations** in Pakistan (PK) and GCC — **target, not achieved** (baseline: 0 verified, 1 test org).  
**Mode:** Concierge — ops verifies every org before treating supply as real.

---

## Principles

1. **Manual verification only** — domain match never auto-approves (`docs/marketplace/EMPLOYER_VERIFICATION_OPERATIONS.md`).
2. **Unverified orgs cannot publish live** — publish → `pending_review`, `is_active=false` until verified.
3. **Never represent sourced jobs as employer-owned** — 1614 sourced active jobs in Compose are ingestion inventory, not pilot employer supply.
4. Track funnel using **marketplace event names** (`docs/marketplace/MARKETPLACE_EVENT_TAXONOMY.md`).

---

## Concierge workflow

### Phase A — Invite and identity

| Step | Owner | Do | Marketplace / audit signal |
| --- | --- | --- | --- |
| A1 | Founding / sales | Qualify org (legal entity, hiring intent PK/GCC) | CRM row created |
| A2 | Employer | Register: `POST /api/v1/employer/auth/register` | `employer_registered` |
| A3 | Employer | Create / select org | `organization_created` |
| A4 | Ops | Collect offline evidence: incorporation, website, LinkedIn, callback to listed phone | CRM notes only |
| A5 | Employer | Submit `POST /api/v1/employer/orgs/{id}/verification-request` | Queue: `GET /api/v1/ops/organizations/verification-queue` |

### Phase B — Hiring contact and roles

| Step | Owner | Do |
| --- | --- | --- |
| B1 | Ops | Confirm **hiring contact** (name, role, email, phone) — must match verified org |
| B2 | Employer | List **open roles** intended for publish (title, location, employment type) |
| B3 | Ops | Confirm roles are genuine openings, not aggregators re-listing sourced jobs |

### Phase C — Publish permission and JD quality

| Step | Owner | Do | Signal |
| --- | --- | --- | --- |
| C1 | Ops | Approve: `POST /api/v1/ops/organizations/{id}/verify?status_value=verified&reviewed_by=...` | `organization_verified` |
| C2 | Employer | Create job draft | `job_created` |
| C3 | Ops + employer | **JD validation:** title, description, location, work mode, seniority, no discriminatory text | Manual checklist |
| C4 | Employer | Confirm **location / terms:** worksite country, visa sponsorship honesty, application channel | CRM + job fields |
| C5 | Employer | Publish (verified org) | `job_published` + Typesense active |
| C6 | If unverified (should not happen post-C1) | Publish lands `pending_review` — ops must not market listing as live | Inventory `jobs_requiring_review` |

### Phase D — Application workflow

| Step | Owner | Do | Signal |
| --- | --- | --- | --- |
| D1 | Employer | Choose apply path: external URL vs HireAsian assisted apply | Job `apply_url` / employer apply API |
| D2 | Candidate | Apply via product | `application_started` → `application_submitted` |
| D3 | Employer | Review applicant | `applicant_received`, `applicant_reviewed`, stage events through hire |

**Baseline:** 7 test applications; **0** ATS rows — employer workspace not yet exercised with real hires.

---

## JD validation checklist (manual)

- [ ] Job title matches real opening (not “Various roles” spam)
- [ ] Description ≥ minimum API requirements (no empty publish)
- [ ] Location and remote/hybrid/on-site stated
- [ ] Compensation language legal for target country (if stated)
- [ ] No conflation with sourced aggregator copy without attribution
- [ ] Application URL owned by employer (not generic `example.com` — Compose has 3 bootstrap tests)

---

## Tracking fields (align with marketplace events)

Log in CRM when event may lag API:

| CRM field | Maps to event / table |
| --- | --- |
| `registered_at` | `employer_registered` |
| `org_id` | `organizations.id` |
| `verification_submitted_at` | verification application `created_at` |
| `verified_at` | `organization_verified`, `verification_decided_at` |
| `first_job_published_at` | `job_published` |
| `first_applicant_at` | `applicant_received` |
| `first_hire_at` | `candidate_hired` |

---

## CRM — 10 concierge slots (blank template)

**Do not pre-fill fake employers.** Copy row per real org as onboarded.

| # | Org legal name | Contact name | Contact email | Country (PK/GCC) | Status | Verification submitted | Verified (Y/N) | First job ID / title | Published (Y/N) | Notes |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | | | |
| 2 | | | | | | | | | | |
| 3 | | | | | | | | | | |
| 4 | | | | | | | | | | |
| 5 | | | | | | | | | | |
| 6 | | | | | | | | | | |
| 7 | | | | | | | | | | |
| 8 | | | | | | | | | | |
| 9 | | | | | | | | | | |
| 10 | | | | | | | | | | |

**Status vocabulary:** `Prospect` | `Invited` | `Registered` | `Pending verification` | `Verified` | `First job live` | `Paused` | `Rejected`

**Compose TEST row (exclude from CRM KPIs):** `Phase8 Co`, user `phase8_*@example.com`, 1 job `pending_review`.

---

## Rejection path

`POST /api/v1/ops/organizations/{id}/verify?status_value=rejected` with `reviewer_notes`. Employer may resubmit; do not delete org row.

---

## Related docs

- `docs/marketplace/EMPLOYER_VERIFICATION_OPERATIONS.md`
- `docs/marketplace/EMPLOYER_ACTIVATION.md`
- `docs/operations/PHASE_11_PILOT_READINESS.md`