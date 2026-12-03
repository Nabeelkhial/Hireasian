# Staging environment parity checklist

Use before calling staging “prod-like.”

- [ ] Same major Postgres / Redis / Typesense versions as intended prod
- [ ] `HIREASIAN_ENV=staging` (not production) with non-default secrets
- [ ] `CORS_ORIGINS` lists only staging web/Expo origins
- [ ] Rate limits **enabled** (`HIREASIAN_DISABLE_RATE_LIMIT` unset)
- [ ] Email sink or dedicated ESP sub-account (never prod domain)
- [ ] QA entitlements API allowed only if intentional
- [ ] Store billing webhooks **blocked** unless sandbox store configured
- [ ] Migrations applied; backup snapshot taken before destructive tests
- [ ] `scripts/config_lint.py` run with staging secrets (should pass if secrets unique)
- [ ] Smoke: health, register/login, discover list, employer login
