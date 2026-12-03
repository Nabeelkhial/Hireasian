# Bug Report

## Remediated (2026-12-02) — see `docs/qa/REMEDIATION_REPORT.md`

### BUG-001 / RESUME-08 — Markdown `###` roles (P1) — FIXED in source

Unit regressions green (`test_resume_parse_markdown.py`). **Rebuild Docker API** to ship to `:8000`.

### BUG-002 / SEC-03 — Script in name fields (P2) — FIXED in source

`sanitize_plain_text` → 422 on HTML/script. Tests in `test_profile_sanitize.py`. Rebuild Docker API for live enforce.

### BUG-003 / PYTEST-01 — Typesense polluting jobs unit tests (P2) — FIXED

`test_jobs_list.py` forces `TYPESENSE_ENABLED=0`. Full pytest **50 passed**.

### BUG-004 / MOB-01 — Blank Expo root (P1) — FIXED + workflow-verified

Root redirect hardened. Final regression exercised Discover, Saved, Applications, Profile, Career stub on Expo web (`docs/qa/FINAL_REGRESSION_REPORT.md`, `docs/qa/evidence/final_regression/`).

## Closed / non-bugs from original audit

- APPLY-02 initial FAIL was **test sequencing** (upload after template reset to draft). Re-run with ready resume → PASS.
- Duplicate application prepare returns same id → intended.
- Applied without `confirmed` → 422 → intended product rule.

## Open after remediation

| Sev | Item |
| --- | --- |
| Product | Password reset, email verify, RevenueCat, career chat, notifications (NOT IMPLEMENTED) |

Live Docker rebuild verified 2026-12-02: RESUME-08 + SEC-03 **PASS** on `:8000` (`post_rebuild_verification.json`).
