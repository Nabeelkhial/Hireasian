# Phase 22 — Release readiness

## Verdict

**Locally ready for controlled candidate UX + HireAsian in-platform autonomous apply.**  
**Not production-ready** as a universal auto-apply product. External ATS adapters remain blocked. Remote CI not yet verified. Corridor liquidity for Pakistan→GCC is thin.

## Ready (with evidence)

- Assisted default; explicit consent grant/revoke; pause/resume
- Pre-submit consent + job validity + uncertain-outcome handling
- Duplicate protection (application + ATS unique constraints)
- Mobile autonomous apply screens wired to real APIs
- Queue visibility with honest statuses including `submission_unknown`
- Corridor inventory ops endpoint (live Compose numbers documented)
- Local API suite green (179 passed / 6 skipped)
- Mobile unit tests + typecheck green
- CI workflow file added

## Blocked / requires human approval

| Item | Blocker |
| --- | --- |
| Greenhouse / Lever live submit | Employer-issued credentials + authorised sandbox |
| Browser automation | Stub only; no CAPTCHA bypass ever |
| Remote CI green badge | Needs push/PR Actions run |
| Production deploy | Config, secrets, monitoring, backups, provider auth not verified here |
| Pakistan→GCC pilot liquidity | Inventory gap (PK 3 / AE 6 / SA 0 / QA 0) — commercial/ops, not scraping |

## Must not be claimed

- Universal auto-apply across marketplace jobs
- That Greenhouse/Lever/Ashby/SmartRecruiters are operational
- That revocation undoes employer-accepted applications
- Production readiness / remote CI success without verification
- Production relevance of synthetic matching P@10
- That missing salary equals salary fit

## Deployment status

- **Code:** present on local `main` working tree (dirty tree preserved; many prior untracked files)
- **Compose API/worker:** rebuilt and healthy for corridor endpoint
- **Migration head:** `20261202_0022` (no new migration)
- **Production:** not deployed by this phase
