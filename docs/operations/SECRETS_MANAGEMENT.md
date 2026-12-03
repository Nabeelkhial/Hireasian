# Secrets management (no Compose defaults in prod)

## Rules

1. Production/staging secrets live only in the host secret store (Doppler/AWS SM/GCP SM/1Password Connect) — **never** in git.
2. Compose `.env` / `hireasian-dev-*` values are **lab only**.
3. Before any prod-like boot: `HIREASIAN_ENV=production python3 scripts/config_lint.py` must exit 0.
4. Rotate per `SECRET_ROTATION.md`.

## Forbidden in production

- `JWT_SECRET` / ops / webhook values in `DEFAULTS` from `config_lint.py`
- `HIREASIAN_DISABLE_RATE_LIMIT=1`
- `CORS_ORIGINS=*`
- Shipping `EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS=1` in store builds

## Lab status

- [x] Lint + docs
- [ ] Staging secrets loaded from a real secret manager (ops)
- [ ] Prod secrets loaded + rotation owners named (ops)
