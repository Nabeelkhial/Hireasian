# RB-01 — Staging secrets & ops checklist (lab)

**Date:** 2026-12-02  
**Goal:** Document what production/staging must set before any release claim.  
**Does not** rotate live secrets or deploy.

## Required env (staging/production)

| Variable | Lab default OK? | Production rule |
| --- | --- | --- |
| `HIREASIAN_ENV` | `development` | Must be `production` / `staging` |
| `JWT_SECRET` | short lab value | Long random; never `changeme` / `dev` |
| `HIREASIAN_OPS_TOKEN` | `test-ops-token` | Unique; rotate quarterly |
| `HIREASIAN_WEBHOOK_SECRET` | `hireasian-dev-webhook` | Unique; not Compose default |
| `APPLICATION_CONFIRM_WEBHOOK_SECRET` | optional lab | Required if email confirm webhook used |
| `HIREASIAN_STORE_WEBHOOK_SECRET` | unset | Required before enabling store webhooks |
| `HIREASIAN_ALLOW_QA_ENTITLEMENTS` | allowed in dev | Must be `0` / unset in store builds |
| `HIREASIAN_ALLOW_STORE_BILLING_WEBHOOK` | unset | Only `1` with real receipt validation |
| `RESEND_API_KEY` / `RESEND_FROM` | unset → blocked | Required for transactional email |
| `DATABASE_URL` | Compose local | Managed Postgres; backups enabled |

## Automation

```bash
# Non-prod: skips
python3 scripts/config_lint.py

# Prod fixture: must FAIL when defaults are present (CI job `config-lint`)
HIREASIAN_ENV=production HIREASIAN_OPS_TOKEN=test-ops-token \
  JWT_SECRET=changeme python3 scripts/config_lint.py
```

## Manual drills (before claiming staging validated)

1. [ ] Secret rotation procedure documented for JWT + ops token  
2. [ ] Backup restore drill for Postgres (point-in-time or snapshot)  
3. [ ] Monitoring/alerts on API 5xx and worker heartbeat  
4. [ ] On-call owner named in `INCIDENT_RESPONSE_RUNBOOK.md`  
5. [ ] `GET /api/v1/health/ready` green in staging  

## Exit criteria (RB-01)

Staging checklist green + config_lint green on staging env + restore drill recorded.  
**Not closed by this lab doc alone.**
