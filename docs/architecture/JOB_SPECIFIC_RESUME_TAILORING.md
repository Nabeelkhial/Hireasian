# Job-Specific Resume Tailoring (tailor-1.0.0)

**Status:** Implemented (Step 6.5) · **Production:** prohibited until human review  
**Paid AI:** none  

## Purpose

Convert Job-Specific Resume Intelligence (`rj-2.0.0`) into **candidate-controlled** resume edits for a single job — without inventing employment history, metrics, certifications, or upgrading claimed → demonstrated skills.

This is **not** a new intelligence engine. It consumes JSRI + master resume facts/document.

## Relationship to other products

| Product | Version | Mutates master resume? |
| --- | --- | --- |
| Resume Intelligence V2 | `ri-v2.1.2` | No (facts via explicit PUT) |
| JSRI | `rj-2.0.0` | No (decisions only) |
| Tailoring | `tailor-1.0.0` | **No** — writes `job_resume_versions` only |
| Match | `match-1.0` | Unchanged |

## Architecture

```
Master (candidates.resume_*) ──clone──► job_resume_versions.document
JSRI snapshot (rj-2.0.0) ──► tailor-suggest-1.0.0 ──► suggestions[]
                                      │
                         accept / reject / edit (candidate)
                                      │
                                      ▼
                         document + change_history (version only)
                                      │
                         approve ──► status=approved
                                      │
                         optional associate ──► application.package.resume_version_id
```

### Module layout

- `services/api/app/modules/job_resume_tailoring/` — document clone, suggestions, integrity, apply, service
- `services/api/app/models/job_resume_version.py` — `JobResumeVersion`
- Migration `20261202_0026`

### Versions

| Pin | Value |
| --- | --- |
| Tailoring engine | `tailor-1.0.0` |
| Suggestion ruleset | `tailor-suggest-1.0.0` |

## Candidate control

Every suggestion supports **Accept**, **Reject**, **Edit**, and **compare** (original vs proposed). Rejected suggestions remain in history. Nothing auto-applies.

## Integrity rules

Edits are rejected when they:

- Introduce numbers/metrics not present in original text or confirmed facts
- Invent employer/role lines (`Title — Company`) absent from facts
- Add skills not on confirmed facts
- Use kind `upgrade_to_demonstrated`

Missing evidence → `request_input` suggestions with empty `proposed_text`.

## APIs

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/v1/jobs/{job_id}/resume-versions` | Create/reuse draft |
| GET | `/api/v1/jobs/{job_id}/resume-versions` | History |
| GET | `/api/v1/jobs/{job_id}/resume-versions/{id}` | Detail |
| POST | `.../suggestions/{sid}/decision` | accept\|reject\|edit |
| POST | `.../approve` | Mark approved for application use |
| GET | `.../preview` | HTML |
| GET | `.../export?format=pdf\|md\|html` | PDF supported; DOCX → 422 |
| PUT | `/api/v1/applications/{id}/resume-version` | Associate version (no submit) |

## Mobile

- `/job/resume-tailor/[id]` — suggestions + approve + export entry
- Job detail + JSRI screen CTAs
- Application preview — select master vs job-specific version

## Export

Reuses `render_pdf_bytes` / `render_html` / `render_markdown` from the resume builder. DOCX is **upload-only** in HireAsian; export returns `docx_export_unsupported`.

## Non-goals (Step 6.5)

- Auto-submit applications
- Promote version → master (explicit future flow)
- Paid LLM rewriting
- Step 7 / production deploy
