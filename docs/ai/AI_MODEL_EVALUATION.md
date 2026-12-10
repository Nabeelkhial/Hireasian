# AI Model Evaluation

Rule: any AI step must beat the deterministic baseline on synthetic data before it is allowed to
spend money in production. If a model invents a candidate qualification, the workflow fails.

## Status (2026-12-09)

| Eval | Data | Baseline (no AI) | AI | Cost |
| --- | --- | --- | --- | --- |
| Job skill extraction | 50 synthetic posts, seeded | precision 1.00, recall 1.00, exact set 1.00 | not run | $0 |
| Job salary extraction | same 50 posts, 9 formats | exact 1.00 (was 0.88 before the fix below) | not run | $0 |
| Resume parsing | 40 synthetic resumes, seeded | skills 1.00/1.00, roles 1.00 (was 0.43), employer kept 1.00 (was 0.80), degree 1.00 (was 0.65), invented sensitive facts 0 | not run | $0 |
| Application answers: routing | 15 must-not-draft + 8 ordinary questions | 15/15 stopped (was 5/15), 0/8 over-blocked | n/a | $0 |
| Application answers: invented-claim grader | 4 graded answers | 4/4 | not run | $0 |
| Matching (existing pack, `matching/eval_dataset`) | 300 synthetic pairs | 0 bad matches in top 10; strong 100, weak 35; all 119 hard constraints hold; precision@10 0.5 is a tie with salary-unknown strong matches, not a ranking error | no model used | $0 |

No model has been called: the machine running these has no AWS credentials, and the AWS account
was still being verified. All AI cells stay empty until a real call is made; nothing here is
estimated or simulated.

## Job extraction eval

`services/ingestion/evals/job_extraction_eval.py` (run with `uv run python evals/job_extraction_eval.py -v`).
It builds 50 job posts from templates with known answers, mixing alternate spellings (Golang, k8s,
React.js, PowerBI, "ML") with sentences that must be ignored: "go-to-market", "excel at",
"We raised $12M", "2M users". It scores skill precision and recall and exact salary parsing.

**What it found:** salary amounts that start with a single digit ("SGD 8,000 - 10,000 per month",
"$5,000 per month") were not parsed at all, and "$5000 - $7000" read the top as $700. That hits
most monthly salaries. Fixed in `parse_salary`; covered by
`tests/test_phase4_intelligence.py::test_parse_salary_four_digit_monthly_amounts`.

**Limits of this eval:** the skills come from the extractor's own list, so it measures spelling and
trap handling, not coverage of skills outside the list. Real postings are messier than templates.
A sample of real, public job posts with hand-checked answers is the next step.

## Resume parsing eval

`services/api/evals/resume_parse_eval.py` (`PYTHONPATH=. uv run python evals/resume_parse_eval.py -v`).
40 resumes built from templates with varied headings, skill separators, date styles and role
layouts. It found, and these are now fixed in `app/services/resume_parse.py`:

- Headings "Employment History", "Academic Background", "Skills & Tools", "Key Skills" were not
  recognised, so whole sections were lost or misfiled (degrees counted as jobs).
- Dates "01/2021 - Current" and "March 2019 to December 2020" were not read as date ranges.
- A company on its own line above "Title, dates" was dropped from the role.
- "B.Sc.", "M.Sc", "B.Tech", "B.A.", "M.S." were not recognised as degrees without "University".

Regression test: `tests/test_resume_workflow.py::test_parser_reads_common_layouts_found_by_eval`.

## Application answer eval

`services/api/evals/application_answer_eval.py`. Two parts:

1. **Routing.** Questions only the candidate may answer must never reach the model. Before this
   eval, 10 of 15 did: work authorization, right to work, work permit, current salary, salary
   history, nationality, date of birth, religion, marital status, citizenship. The model's prompt
   asked it to reply UNKNOWN, but the prompt was the only protection. Now
   `is_sensitive_question` (`app/modules/autonomous_apply/prepare.py`, whole-word matching) stops
   all 15 before any call. A candidate's own saved answer to such a question is still used.
   The form-review step of auto-apply keeps its original, narrower list: widening it would hold
   more applications for review, which changes submission behaviour and needs a product decision.
2. **Invented-claim grader.** `unsupported_claims(answer, facts)` lists numbers, degrees and
   capitalised names in an answer that the candidate's confirmed facts don't contain. Paid runs
   fail any answer where it finds something. It is a cheap first filter: it will miss a claim that
   reuses words from the facts in a false way.

## Before the first paid run

1. Add model calls to the two evals above (resume enrichment on the 40 resumes; drafts for the
   8 ordinary questions per synthetic candidate), graded by the same checks.
2. Run the AI path once per item with `AI_DAILY_BUDGET_USD` set to the stage's ceiling
   (`AI_COST_CONTROL.md`). 50 items at about $0.001 each is about $0.05, estimated.
3. Fail the run if any output claims a fact absent from the input.
