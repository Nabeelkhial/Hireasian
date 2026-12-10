# 06 Autonomous and assisted apply

10/10 means: when HireAsian can send an application, it does, correctly, and proves it; when it
can't, the candidate finishes in about 10 seconds with everything filled. Never a fake success.

## What 10 looks like
- Policy blocks ineligible jobs (country, plan, consent, limits) with a plain reason.
- Every outcome is one of: sent (confirmed), handed off (with reason and prefilled form), or
  waiting; `/ops/autonomous-apply/outcomes` shows the rate per site.
- Direct submission for HireAsian employer jobs works end to end and is covered by a test.
- Official employer integrations (Greenhouse Job Board API with the employer's key, Lever postings
  API with the employer's key) are implemented behind employer opt-in.
- Assisted fill covers multi-page forms (re-fill on each page load), file upload of the resume,
  and common screening questions.

## How to look
1. Read `services/api/app/modules/autonomous_apply/` and run its tests.
2. In the simulator (live submission off), swipe right on a HireAsian employer job and on a
   Greenhouse job; follow both to their end state.
3. Check `/ops/autonomous-apply/outcomes` against what you saw.

## Open gaps
- Done 2026-12-09: assisted auto-fill now runs once per loaded page URL (multi-page forms that navigate).
  Left: single-page-app steps with no page load still need "Fill Step". Not run on a real ATS yet.
- Resume file upload in assisted fill is not automated (WebView file input).
- Employer-key integrations for Greenhouse/Lever are not built (needs an employer partner to test:
  mark `blocked` if no test key exists).

## Don't
- Never bypass CAPTCHAs or bot detection, never turn on `AUTO_SUBMIT_LIVE`, never send a real
  application from this loop, never automate LinkedIn or Indeed.
