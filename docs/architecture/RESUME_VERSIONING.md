# Resume Versioning

**Status:** Additive model introduced in Step 6.5  
**Production:** prohibited until human review  

## Model

| Layer | Storage | Purpose |
| --- | --- | --- |
| Master resume | `candidates.resume_document`, `resume_facts`, `resume_text`, file columns | Authoritative profile |
| Job-specific versions | `job_resume_versions` | Draft/approved tailored copies per job |
| Application association | `applications.package.resume_version_id` | Which version preview/export uses |

Master is **never** silently overwritten by tailoring.

## Table: `job_resume_versions`

Key columns:

- `candidate_id`, `job_id` — ownership + job association
- `jsri_snapshot_id` — optional link to JSRI analysis used to seed suggestions
- `status` — `draft` \| `approved` \| `archived`
- `label` — idempotency discriminator (`draft`, `draft-<hex>`, …)
- `source_facts_revision`, `job_description_revision` — fingerprint pins
- `tailoring_engine_version`, `suggestion_ruleset_version`
- `document` — same shape as `candidates.resume_document`
- `markdown` — rendered preview
- `suggestions`, `decisions`, `change_history` — candidate control audit trail
- `approved_at`

Unique constraint: `(candidate_id, job_id, source_facts_revision, tailoring_engine_version, label)` prevents accidental duplicate drafts for the same facts/engine while allowing `force_new` via a new label.

## Lifecycle

1. **Create draft** — clone master document; generate suggestions from JSRI; reuse existing draft when fingerprints match.
2. **Decide** — accept/reject/edit updates `document` + `change_history` on this row only.
3. **Approve** — sets `status=approved` (still not master).
4. **Associate** — application package points at version id; submit remains a separate user action.
5. **Facts change** — new facts fingerprint → new draft on next create (old versions retained).

## Change history

Append-only entries: `{at, suggestion_id, decision, path, before_text, after_text, …}`. Rejected decisions are kept so candidates can see what they declined.

## Safety

- IDOR: all reads/writes scoped by `candidate_id == current candidate` and matching `job_id`.
- Concurrent draft create: unique constraint + reuse query.
- Editing an approved version demotes it back to `draft` (requires re-approve).
- Archived versions are not editable.

## Migration

`alembic/versions/20261202_0026_job_resume_versions.py` — create table only; no alterations to master resume or JSRI/RI tables.
