# Quick Apply / AI Application Engine Report

## Product rules verified

| Rule | Evidence | Status |
| --- | --- | --- |
| Cannot prepare without resume ready | 422 “Add and confirm your resume…” | PASS |
| Cannot prepare without plan/quota | Entitlements gate (`can_prepare`) | PASS (with yearly QA plan) |
| Package includes cover letter from facts | cover_len≈194; deterministic template | PASS |
| Applied requires confirmation | PATCH Applied → 422 until confirmed | PASS |
| Duplicate prepare returns same application | Same UUID | PASS |
| IDOR on application detail | Other user 404 | PASS |
| Webhook confirmation gated | 401 without secret | PASS |
| Real ATS / employer submit | Assisted browser only; no sandbox ATS called | **NOT TESTED / no real submit** |
| Upload after ready resets draft | By design until facts reconfirmed | Documented |

## AI generation quality

- Cover letter references job title + company + confirmed lead role/summary only.  
- No fabricated degrees/employers observed in packages from persona smoke.  
- Candidate can edit package in mobile preview routes (UI not exercised — API package present).

## Assisted apply

- Mobile routes `/apply/assisted/[id]` and status `channel=assisted` appear in smoke.  
- **No real employer contact** performed (per QA rules).  
- Mark employer-site submission: **BLOCKED/N/A** for production claim.

## Failure modes tested

| Mode | Status |
| --- | --- |
| Missing resume | PASS gate |
| Unconfirmed Applied | PASS gate |
| Ambiguous ATS timeout | NOT TESTED (no ATS client) |
| Network interrupt mid-prepare | NOT TESTED |

## Verdict

**Application preparation + honesty gates are solid on API.** End-to-end “submitted to employer” is intentionally assisted and was not externally confirmed — do not market as automatic apply success.
