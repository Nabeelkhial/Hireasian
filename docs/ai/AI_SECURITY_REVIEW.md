# AI Security Review (2026-12-10)

Scope: every model call path, the tool loop, prompts, caching, logging and the auto-apply
drafter. Code review plus offline tests; no live model was called.

## Holds

| Requirement | Where | Evidence |
| --- | --- | --- |
| No credentials in source | boto3 reads the environment; `.env.production.example` has blanks only | grep, review |
| No unrestricted DB access or SQL by the model | tools are fixed read-only functions with per-call identity checks | `ai_tools/registry.py` |
| Model can't submit applications | submission is outside the model path; `AUTO_SUBMIT_LIVE` off | `browser_form.py` |
| No cross-user cache leaks | cache key includes the candidate id; employer calls aren't cached | `test_cache_serves_repeat_free_and_scoped_per_candidate` |
| No prompts or resumes in logs | log lines carry task, model, status, error codes; provider error bodies redacted | review of `llm/`, `openui.py` |
| Protected attributes not used in matching | engine asserts they're absent | `test_matching_fairness.py` |
| Spend can't run away | kill switch, daily/monthly USD caps, candidate limits, breaker | `test_ai_spend_guard.py` |

## Fixed in this review

1. **Sensitive questions reached the model.** Work authorization, right to work, salary history,
   nationality, date of birth and 5 more were sent to the model for a draft; only the prompt asked
   it to say UNKNOWN. Now stopped before the call (`is_sensitive_question`).
2. **Fence escape.** A resume or job post containing `<<<UNTRUSTED_..._END>>>` could close its
   untrusted-content fence and continue as if it were instructions. Marker characters are now
   stripped from fenced text (`test_untrusted_document_cannot_close_its_own_fence`).
3. **Unfenced employer text in apply drafts.** The job title and the form question, both from the
   employer's site, went into the prompt as plain text. Both are now fenced.

4. **AI drafts could be submitted unseen** (decided 2026-12-10: hold for approval). Auto-apply now
   only sends answers the candidate has approved. A new AI draft is saved as `ai_draft` and the
   application goes to "Finish these" (`ai_draft_needs_approval`). There the draft is pre-filled
   for review with an "Approve & Fill" button; approving saves it as the candidate's own answer
   (`user_verified`), so later applications reuse it without asking. The app's autofill never
   fills an unapproved draft on its own. Tests: `test_apply_free_text.py`,
   `semantic-matcher.test.ts`.

## Open

1. **Form-review list is narrower than the model gate.** Auto-apply's review step still uses the
   original marker list, so a saved answer to "Are you authorized to work in X?" can be filled
   without review. Widening it holds more applications; needs a product decision.
2. **Injection detection is pattern-based.** The fence and the warning header are defence in
   depth; the real protection is that the model has no write tools. Keep it that way.
3. **Live red-team not run.** Prompt-injection behaviour of Claude Haiku 5.5 on Bedrock is
   untested until credentials exist.
