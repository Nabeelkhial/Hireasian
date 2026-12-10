# 10 Security and privacy

10/10 means a security review finds nothing above low severity and candidate data is handled the
way the privacy policy says.

## What 10 looks like
- Every endpoint authorises by owner (no IDOR); ops routes require ops auth.
- No secrets in the repo or logs; tokens never logged; PII redacted in analytics.
- Account deletion purges data on schedule; data export works.
- Dependencies without known critical CVEs.

## How to look
1. Use the `security-review` skill on one module per tick (start with `api/v1/applications.py`,
   `autonomous_apply.py`, `swipes.py`).
2. grep logs and `capture(` calls for email, phone, tokens.
3. `uv pip list --outdated` / `pnpm audit --prod` and fix criticals.

## Open gaps
- Done 2026-12-09: application-id routes (autonomous + /applications) are owner-scoped; locked in by
  tests/test_phase22_autonomous_apply.py::test_other_user_cannot_touch_my_application (7 routes, 404).
- Done 2026-12-09: employer cross-org: org B with its own org path + org A's applicant/job ids gets
  403/404 on 9 routes (read, resume, stage, notes, tags, interviews, applicants, edit, close); control
  shows the same bodies succeed for org A (tests/test_phase9_employer.py). No leak found.
- Done 2026-12-09: candidate-owned rows. Tested (404 to another user, 2xx to owner): notification read,
  assistant conversation, screening-answer delete (test_phase22_autonomous_apply.py). Read and confirmed
  owner-scoped in code: resume versions, RI + career snapshots (*_for_candidate filter by candidate_id),
  mock interview sessions (_get_owned_session), campaign pause/resume. Saved jobs have no id routes.
- Done 2026-12-09: no capture() call sends PII; API and mobile scrub() drop PII key parts and email values (tested).
- Done 2026-12-09: scripts/dependency_audit.sh clean at high/critical (pip-audit API + ingestion: 0;
  pnpm prod: 0 high, 2 moderate). CI audit job is now a hard gate (continue-on-error removed).
  The 2 moderate: minimatch 10.2.6 via expo > @expo/fingerprint (build-time globbing, not user input);
  clears when Expo bumps it. Forcing minimatch 11 risks breaking Expo tooling.
- Done 2026-12-09: resume upload read the whole body into memory before the 5 MB check and had no rate
  limit (each upload runs the parser). Now reads at most 5 MB + 1 byte and allows 30 uploads/hour per
  candidate (test_resume_workflow.py). Auth routes were already rate-limited.
- Not checked yet: upload content is trusted by file extension only (no magic-byte check); security headers.

## Don't
- Never print, move or commit secrets while investigating.
