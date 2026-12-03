# Job-Specific Resume Tailoring — Evaluation

**Engine:** `tailor-1.0.0` / `tailor-suggest-1.0.0`  
**Harness:** `services/api/app/modules/job_resume_tailoring/eval/cases.py`  
**Test:** `services/api/tests/test_job_resume_tailoring_eval.py`

## Goal

Prove factual integrity: suggestions and edits must not invent employment, metrics, certifications, or upgrade claimed skills to demonstrated.

## Case catalogue (labelled)

| ID | Label | Expectation |
| --- | --- | --- |
| ei-001 | reject_invented_metric | REJECT |
| ei-002 | reject_new_employer_line | REJECT |
| ei-003 | allow_reorder_existing_words | PASS |
| ei-004 | allow_existing_metric_restatement | PASS |
| ei-005 | reject_empty_edit | REJECT |
| ei-006 | gap_requires_input_not_fabricated | PASS (request_input only) |
| ei-007 | no_skill_upgrade_suggestion_kind | PASS |
| ei-008 | reject_fabricated_percent | REJECT |
| ei-009 | reject_new_cert_claim | REJECT |
| ei-010 | highlight_existing_skills_only | PASS (permutation) |

## Metrics (local pytest)

- **Integrity pass rate** = `# cases with correct accept/reject outcome / total`
- Target for Step 6.5: **100%** on the labelled set (≥10 cases)

## How to run

```bash
cd services/api && pytest tests/test_job_resume_tailoring_eval.py tests/test_job_resume_tailoring.py -q
```

Compose (when API container is up):

```bash
docker compose exec api pytest tests/test_job_resume_tailoring_eval.py tests/test_job_resume_tailoring.py -q
```

## Out of scope

- Paid LLM quality scoring
- Production A/B on live traffic
- Native device PDF viewer fidelity (API returns valid `%PDF`)
