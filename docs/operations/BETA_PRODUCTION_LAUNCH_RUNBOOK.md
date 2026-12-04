# Beta Production Launch Runbook

**Scope:** Candidate API + Candidate Expo only. Do **not** change employer web, employer APIs, employer DB models, or `/employer-web` product behavior.

**Honesty:** No auto-Applied, no fabricated right-to-work, no match score as “chance of hire”, no hardcoded `US$9.99`, no lab unlocks in beta builds (`EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS=0`, `EXPO_PUBLIC_STORE_BILLING=0`).

---

## 0. Preflight (local)

```bash
# API
cd services/api
. .venv/bin/activate
unset PYTHONPATH   # bootstrap_path must load hireasian_ingestion alone
pytest -q
# expect: 323+ passed

# Mobile
cd apps/mobile
npx tsc --noEmit
npx vitest run
# expect: all green (incl. apiUrl fail-closed + 429 + beta billing)
```

Confirm `git status` shows **no** employer API/web/DB model regressions.

---

## 1. Git backup & tag

```bash
cd /path/to/HireAsian
git status
git add -A   # only after reviewing — exclude .env / secrets / APKs
git commit -m "$(cat <<'EOF'
Prepare candidate beta-production launch hardening.

EOF
)"
git tag -a v1.0.0-beta.1 -m "Candidate internal beta production"
git push origin HEAD
git push origin v1.0.0-beta.1
```

---

## 2. Hosted HTTPS API (+ Postgres + Typesense)

### Required env (see `services/api/.env.production.example`)

| Var | Notes |
| --- | --- |
| `HIREASIAN_ENV=production` | Enables `production_guard` |
| `DATABASE_URL` | Postgres |
| `HIREASIAN_JWT_SECRET` | Long random; **not** a known lab default |
| `CORS_ORIGINS` | Explicit origins — **never** `*` |
| `REQUIRE_EMAIL_VERIFICATION=false` | Beta: register mints tokens immediately |
| `HIREASIAN_OPS_TOKEN` / webhook secrets | Required by config_lint |

Optional / deferred: `RESEND_API_KEY`, RevenueCat, APNs/FCM, `REDIS_URL`.

### Deploy

Build context = **monorepo root** (Dockerfile copies `services/api` + `hireasian_ingestion`):

```bash
docker build -f services/api/Dockerfile -t hireasian-api:v1.0.0-beta.1 .
# entrypoint: production_guard → alembic upgrade head → uvicorn
docker run --env-file .env.production -p 8000:8000 hireasian-api:v1.0.0-beta.1
```

Health:

```bash
curl -fsS https://YOUR_API_HOST/api/v1/health
curl -fsS https://YOUR_API_HOST/api/v1/ready   # DB connectivity
```

Typesense: set `TYPESENSE_*` when search is live; API degrades without it for list/detail if configured.

---

## 3. Seed Maestro beta candidate (resume_ready)

Authenticated Maestro flows `02`–`04` need a candidate with a ready resume:

```bash
API=https://YOUR_API_HOST   # or http://127.0.0.1:8000 for lab
EMAIL=beta.maestro.e2e@example.com
PASS='MaestroSmoke99'
RESUME="/Users/nabeelkhayal/Downloads/Nabeel Khial - Technical Product Manager Resume.pdf"

# Register (verification skipped when REQUIRE_EMAIL_VERIFICATION=false)
TOK=$(curl -fsS -X POST "$API/api/v1/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"first\":\"Beta\",\"last\":\"Maestro\"}" \
  | python -c 'import sys,json; print(json.load(sys.stdin)["access_token"])')

# Upload resume PDF (then confirm facts in-app if status stays draft)
curl -fsS -X POST "$API/api/v1/resumes" \
  -H "Authorization: Bearer $TOK" \
  -F "file=@${RESUME};type=application/pdf"
```

Use the same `EMAIL` / `PASS` as Maestro env (`apps/mobile/.maestro/config.yaml` defaults).

---

## 4. EAS Secrets + beta Android builds

Set **EAS Secrets** (project `@nabeelkk/hireasian`):

```bash
cd apps/mobile
eas secret:create --name EXPO_PUBLIC_API_URL --value https://YOUR_API_HOST --scope project
# Optional overrides:
# eas secret:create --name EXPO_PUBLIC_PRIVACY_URL --value https://hireasian.com/privacy
# eas secret:create --name EXPO_PUBLIC_TERMS_URL --value https://hireasian.com/terms
```

Profiles (do **not** change `e2e-android`):

| Profile | Artifact | Notes |
| --- | --- | --- |
| `beta-android` | `.apk` | Direct tester installs; `EXPO_PUBLIC_BETA_MODE=1`, QA/billing off, HTTPS required |
| `beta-play` | `.aab` | Play Internal / Closed Testing |

```bash
eas build --platform android --profile beta-android --non-interactive
eas build --platform android --profile beta-play --non-interactive
```

Fail-closed: release builds **throw** if `EXPO_PUBLIC_API_URL` is missing, localhost, or non-HTTPS when beta/require-https is set.

---

## 5. Invite 10–50 Android beta testers

1. Distribute `beta-android` APK via secure link **or** upload `beta-play` AAB to Play Console → Internal testing.
2. Share Privacy / Terms (`https://hireasian.com/privacy`, `https://hireasian.com/terms`).
3. Tell testers: Beta Access — no real store checkout; daily apply caps are honest.

### Authenticated Maestro (device / emulator)

```bash
# APK already installed; API reachable (adb reverse for lab)
adb reverse tcp:8000 tcp:8000   # lab only

cd apps/mobile
maestro test .maestro/ \
  -e APP_MODE=standalone \
  -e BETA_CANDIDATE_EMAIL=beta.maestro.e2e@example.com \
  -e BETA_CANDIDATE_PASSWORD='MaestroSmoke99'
```

Flows: `01` welcome smoke; `02` Discover Pass/Undo/Interested/Saved; `03` ScoreRing → Tailor → Apply Prep (stop before external submit); `04` Profile/Settings/Paywall honesty + `/employer-web` gate.

---

## 6. Six-point physical phone smoke

On a real Android device with the beta APK + HTTPS API:

1. **Register** with a real email + password (≥8 chars) — lands in session without email verify.
2. **Upload resume** → Discover shows job cards.
3. **Pass / Undo / Interested** → Saved tab persists.
4. **Job Detail** → ScoreRing visible; open Tailor / Apply Prep; **do not** complete external ATS submit unless intentional.
5. **Paywall** → “Beta Access” / unavailable note; **no** lab Activate, **no** hardcoded `$9.99`.
6. **Settings** → Data export share sheet works; Delete account confirmation (`DELETE`) schedules removal; Hiring CTA opens employer-web gate only.

---

## Rollback

- Point EAS `EXPO_PUBLIC_API_URL` back / ship previous APK.
- API: redeploy prior image tag; DB via Alembic downgrade only with explicit ops approval.
- Re-enable `REQUIRE_EMAIL_VERIFICATION=1` only after SMTP (`RESEND_API_KEY`) is live — schema already has `email_verified_at`.
