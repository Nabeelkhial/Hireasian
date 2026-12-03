# Employer verification operations

Date: 2026-12-02  
Models: `OrganizationVerificationApplication`, `Organization` (`services/api/app/models/marketplace.py`, `employer.py`)  
Migration: `20261202_0014` (+ org timestamp columns)

## Policy

| Rule | Detail |
| --- | --- |
| **Manual verification only** | Ops must explicitly approve |
| **Domain match is a signal** | `business_email_domain_match` stored; **never** auto-approves |
| **Unverified cannot publish live** | Publish → `pending_review`, `is_active=false` |
| **No fabricated verified orgs** | Compose baseline: **0 verified**, 1 test org (`Phase8 Co`, unverified) |

## Employer API — submit application

`POST /api/v1/employer/orgs/{org_id}/verification-request`

- Auth: employer JWT + permission `org.verify_request`
- Body (`VerificationApplicationIn`): `legal_name`, `website`, `headquarters`, `company_size`, `industry`, `notes`, optional `business_email` (defaults to actor email)
- Creates row in **`organization_verification_applications`** with `status=pending`
- Sets org `verification_status=pending`, `verification_requested_at=now()`
- Computes `claimed_domain` from website/email; sets `business_email_domain_match` boolean
- Audit: `org.verification_requested` with `auto_approved: false`
- Already verified org: returns org data with note only (no duplicate grant)

Response includes `application.id`, `application.status`, `business_email_domain_match`, note **"Pending manual review — not auto-verified"**.

## Ops queue

`GET /api/v1/ops/organizations/verification-queue`

- Auth: **`require_ops_auth`** on entire ops router
- Returns up to 100 pending applications ordered by `created_at` asc
- Each item: id, org id, legal_name, website, claimed_domain, `business_email_domain_match`, headquarters, industry, created_at
- Meta: `count`
- Per-row note: domain match is signal only

## Ops decision

`POST /api/v1/ops/organizations/{org_id}/verify`

Query params:

| Param | Values | Purpose |
| --- | --- | --- |
| `status_value` | `verified` \| `rejected` \| `unverified` \| `pending` | Final org status |
| `reviewer_notes` | optional string | Stored on org + applications |
| `reviewed_by` | default `ops` | Recorded on application rows |

Effects:

- Sets `organizations.verification_status`, `verification_decided_at`, `verification_notes`
- Updates all **pending** applications for org: `reviewed_at`, `reviewed_by`, `reviewer_notes`, status `approved` / `rejected` / `pending`
- On `verified`: emits `organization_verified` marketplace event (idempotent key includes decided timestamp)

## Publish gating

From `POST .../jobs/{id}/publish` (and unverified `reopen`):

- If `org.verification_status != 'verified'` → job `posting_status=pending_review`, not indexed as active published
- Verified org → `published`, Typesense upsert, `job_published` event

**Baseline:** 1 employer job in `pending_review`; **0** published employer-owned jobs.

## Timestamps for audit

| Field | Location |
| --- | --- |
| `verification_requested_at` | `organizations` |
| `verification_decided_at` | `organizations` |
| `created_at` / `updated_at` | `organization_verification_applications` |
| `reviewed_at` / `reviewed_by` | application row on ops decision |

## Runbook steps

1. Employer submits verification request with legal name, website, business context.
2. Ops reviews queue — **do not** approve on domain match alone; verify ownership via manual checklist (incorporation, LinkedIn, callback — process outside repo).
3. Approve: `POST .../verify?status_value=verified&reviewed_by=<handle>&reviewer_notes=...`
4. Reject: `status_value=rejected` with notes; employer may resubmit (new application row).
5. After verified: employer can publish; monitor `job_published` funnel stage.

## Tests

`services/api/tests/test_phase10_marketplace.py::test_verification_application_not_auto_approved` — domain may match but status stays pending until ops verify.