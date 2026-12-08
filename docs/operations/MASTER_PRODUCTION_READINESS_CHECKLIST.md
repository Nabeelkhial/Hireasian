# Master Production Readiness Checklist — HireAsian

**Date:** 2026-12-02  
**Status:** Checklist for future staging→prod; **production deploy not authorised in Master Completion Program**

Mark: `[ ]` open · `[~]` partial · `[x]` done (lab only where noted)

## P0 — Must fix before production

- [~] Secrets management (no Compose defaults in prod) — `SECRETS_MANAGEMENT.md` + config_lint; secret manager load is ops
- [x] JWT / webhook / ops token rotation documented (`docs/operations/SECRET_ROTATION.md`)
- [~] Monitoring + alerting (API, worker, DB, Redis, Typesense) — design + `/health/metrics` + request-id logs; vendor APM ops-owned
- [~] Backup + restore drill verified (runbook written; staging drill still ops-owned)
- [ ] Incident owner / on-call defined (`ONCALL_ROSTER.md` — BLOCKED_PENDING_HUMAN_APPROVAL)
- [~] Applied confirmation path (ESP) verified; forged webhooks rejected (lab: secret + status gate + owner bind + idempotency + prod default-secret reject; live ESP still external)
- [x] Remote CI green on `main` (GitHub Actions, 2026-12-08 push 4f103e2)
- [~] Paywall: real billing **or** paid CTAs disabled in prod builds (release builds: muted plans + “Continue browsing” when store/QA off)
- [x] Autonomous enqueue requires authenticated candidate consistently (Phase 22 Bearer gate)
- [~] CORS / TLS / domains configured for intended hosts (CORS_ORIGINS required by `config_lint` in prod; TLS is ops)
- [~] Rate limits enabled in prod (auth + global IP middleware; `HIREASIAN_DISABLE_RATE_LIMIT` forbidden in prod by `config_lint`)
- [~] No client-only premium entitlements (API blocks plan POST in production; mobile gates QA)

### 2026-12-09 production pass (code side)
- [x] Compose stack builds and boots from an empty volume: migrations, 4 API workers, worker (Chromium launches), collector
- [x] Fresh DB self-seeds the employer registry (27,718 active boards) and collects real jobs within a minute
- [x] Worker image build fixed (libatomic1 for Playwright); registry data shipped in the image
- [x] Demo jobs (example.com) never seeded when `HIREASIAN_ENV=production`
- [x] Entrypoint no longer logs the database password
- [x] Production guard refuses weak/placeholder JWT, ops, webhook, Typesense and DB secrets, and non-https/localhost CORS

## P1 — Before public launch

- [ ] Candidate E2E evidence pack (browser)
- [ ] Employer E2E evidence pack (Playwright)
- [~] Job freshness / duplicate SLOs defined and met (definitions in `JOB_FRESHNESS_SLO.md`; live measurement ops)
- [ ] Email domain verification + delivery monitoring
- [~] Privacy policy / ToS published and linked (draft `/privacy` + `/terms` on web; counsel review still required)
- [x] Data export + deletion request ops path (`DATA_EXPORT_DELETION.md` + `test_soft_delete_and_export`)
- [x] Support process documented (`docs/operations/SUPPORT_PROCESS.md`)
- [~] Migration rollback strategy tested on staging (strategy docbed; staging drill ops-owned)
- [x] File/resume storage access controls reviewed (`RESUME_STORAGE_ACCESS_CONTROLS.md` + path/ownership harden)
- [x] Dependency vulnerability scan clean (2026-12-09: pip-audit clean API + ingestion; JS 0 high/critical, 2 moderate accepted)
- [x] Staging environment parity checklist (`docs/operations/STAGING_PARITY_CHECKLIST.md`)

## P2 — Operational improvements

- [ ] Push notifications (if marketed)
- [ ] Source health dashboard
- [ ] Shadow match metrics (non–hire-probability)
- [ ] Performance baselines recorded with methodology
- [ ] Worker backlog alerts
- [x] Staging environment parity checklist (see P1)

## P3 — Post-launch

- [ ] Interview Intelligence GA
- [ ] Additional ATS boards
- [ ] ESCO/O*NET if licensed
- [ ] Native device continuous QA
- [ ] Advanced recruiter assistance

## Explicit non-goals until approved

- [ ] Production deployment from this program
- [ ] Live autonomous applications to real employers in QA
- [ ] Real customer charges in development
- [ ] Unauthorised outbound email campaigns
- [ ] Paid AI providers without approval

## Sign-off (future)

| Role | Name | Date | Verdict |
| --- | --- | --- | --- |
| Engineering | | | |
| Security / privacy | | | |
| Product | | | |
| Ops | | | |

**Current program verdict:** Do **not** deploy.
