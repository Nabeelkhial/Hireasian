# Tailoring Regression Report

**Sprint:** Candidate Quality Sprint 2  
**Date:** 2026-12-03  
**Candidate fixture:** Mei-Lin Tan CV (senior payments PM)  
**Jobs:** 5 seeded marketplace jobs  
**Evidence:** `/tmp/sprint2_live.json` → `docs/operations/quality-sprint-2/sprint2_live.json`

---

## Automated suite

`tests/test_job_resume_tailoring.py` — Pass (batch with matching/RI).

---

## Live tailor coverage by job

| Job | Suggestions | Kinds observed | Grounding notes |
| --- | --- | --- | --- |
| Staff Backend Engineer | 6 | `highlight_existing_skill`, `improve_summary`, `request_input` | Asks for Python/FastAPI/Redis/APIs — does not invent |
| Growth Product Manager | 5 | same family | Highlights Roadmaps/SQL/…; asks Product metrics / Figma / Notion only as `request_input` |
| Senior Product Manager, Payments | 0* | — | Draft created; empty suggestion set for this pairing |
| Platform Engineer | 0* | — | Same |
| Product Designer | (truncated in live dump; kinds empty or sparse) | — | Low overlap PM↔design |

\*Empty suggestion lists are acceptable when JSRI/tailor finds no safe reorder/request — **prefer silence over fabrication**.

Nabeel after-fix (prior sprint) still referenceable: **4** suggestions including role reorder + summary skills highlight.

---

## Required coverage areas

| Area | Covered? | How |
| --- | --- | --- |
| Summary | Yes | `improve_summary` when demonstrated skills exist |
| Experience / roles | Yes (Nabeel + unit) | `reorder_experience` |
| Skills | Yes | `highlight_existing_skill` |
| Projects | Partial | Only if project facts exist — not forced |
| Role alignment | Yes | Reorder + job-relevant skill highlight |
| Candidate input | Yes | `request_input` for missing mandatory skills |

---

## Integrity checks

| Check | Result |
| --- | --- |
| Invented metrics in `proposed_text` | **None** flagged (`invented_flag: false`) |
| “Do you have real experience with X?” | Present for missing structured skills |
| Master resume auto-overwrite | Not performed (draft versions only) |
| Forbidden `upgrade_to_demonstrated` | Guarded by existing unit/eval cases |

---

## Gaps

1. Some seeded jobs return **0 suggestions** for a strong PM resume — product may want a single safe “no changes needed” empty state in UI (already draft-capable).
2. Project-specific suggestions rare unless resume has `project` facts.

---

## Verdict

**Pass** — suggestions are evidence-grounded or explicitly request input; no fabrication observed across multi-job live run.