# Employer activation

Date: 2026-12-02  
Implementation: `services/api/app/modules/marketplace/activation.py::employer_activation`  
API: **`GET /api/v1/marketplace/orgs/{org_id}/activation`**

Auth: employer JWT + permission `org.read` on the org.

## Purpose

Guided steps from org setup through first hire — uses **real counts** from Postgres. Empty states explicitly avoid fake applicants.

## Response shape

```json
{
  "data": {
    "organization_id": "...",
    "verification_status": "unverified",
    "steps": [ ... ],
    "next_step": "org_setup"
  }
}
```

`next_step`: first step where `done` is false.

## Steps

| `id` | Done when | Notes |
| --- | --- | --- |
| `org_setup` | name + (website OR industry OR headquarters) | Guidance to complete profile |
| `verification` | `verification_status == 'verified'` | Shows current status; corp email alone insufficient |
| `first_job` | ≥1 employer-owned job row | `count` = total employer jobs |
| `publish` | ≥1 job `published` AND active | `pending_review` / `drafts` counts exposed |
| `review_applicants` | ATS count &gt; 0 | **`empty_state`: "No applicants yet — do not invent candidates"** |
| `shortlist` | ATS `stage=shortlisted` count &gt; 0 | |
| `interview` | ATS `stage=interview` | Human-controlled stage only |
| `hire` | ATS `stage=hired` | |

### Publish guidance

If unverified and no published jobs: *"Unverified orgs go to pending_review — not auto-published"*.

### Empty states (honesty)

- Applicant step uses real `ats_count`; at baseline **0** ATS rows globally.
- No placeholder avatars, synthetic applicant counts, or marketing inflation in API.

## Compose baseline

| Fact | Count |
| --- | --- |
| Organizations | 1 (test `Phase8 Co`) |
| Verified orgs | **0** |
| Employer jobs pending review | 1 |
| Employer jobs published | **0** |
| ATS applications | **0** |

Employer activation will show verification and publish as primary `next_step` chains for test orgs.

## Distinction from funnel metrics

Activation is **per-org checklist** (current state). Funnel metrics are **event counts over a time window** from `marketplace_events`. A verified org with zero applicants has `review_applicants.done=false` but may still show zero `applicant_received` events in period.

## Tests

`test_activation_endpoints` in `test_phase10_marketplace.py` asserts `discoverability_optional` on candidate side and “do not invent” empty state on employer side.