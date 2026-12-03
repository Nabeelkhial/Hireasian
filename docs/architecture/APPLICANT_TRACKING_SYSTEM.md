# Applicant Tracking System

## Model

`AtsApplication` — org-scoped, unique on `(organization_id, job_id, candidate_id)`.  
Optional link to candidate-facing `Application` via `application_id`.

## Stages

`applied` → `under_review` → `shortlisted` → `interview` → `assessment` → `offer` → `hired`  
Also: `rejected`, `withdrawn`

Every transition writes `AtsStageHistory` (from/to, actor, note).

## Permissions

- Stage changes: `ats.write`
- Reject: `ats.reject`
- Notes/tags: `ats.write`
- List: `ats.read`

## Privacy

- Discovery cards and applicant lists **omit email/phone** until `resume_unlocked`
- Unlock defaults from candidate `share_resume_on_apply` at apply time
- Recruiter notes stay org-internal

## Entry points

1. Candidate `POST /api/v1/employer/apply/{job_id}` on published employer jobs
2. Fit snapshot stored from `match-1.0` at apply time
