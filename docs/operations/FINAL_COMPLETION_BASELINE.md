# Final Completion Baseline (Phase Zero)

**Recorded:** 2026-12-04  
**Repo root:** `/Users/nabeelkhayal/HireAsian`  
**HEAD:** `0ed8cbe033576fbf3c81785471d82c4232dff455` (`main`)  
**Remotes:** none  
**Working tree:** **dirty** (~143 changed/untracked paths) — **preserve; do not discard**  
**Authorization bound:** local development only — no deploy, push, merge, or production credential use.

---

## Product identity (locked)

HireAsian is a **global** jobs and hiring platform (candidate + employer).  
Not Pakistan-only / Asia-only / GCC-only. Corridors may seed GTM; product remains globally usable.  
Candidate mobile is highest priority; employer is **web-first** and must remain functional.

---

## Repository map

| Area | Path |
| --- | --- |
| Candidate mobile | `apps/mobile` (Expo ~58) |
| Public / employer web | `apps/web` (Next.js) |
| API | `services/api` (FastAPI) |
| Ingestion | `services/ingestion` |
| Design handoff | `design/` |
| Tokens / contracts | `packages/tokens`, `packages/contracts` |
| CI | `.github/workflows/ci.yml` |
| Compose | `docker-compose.yml`, `.env.docker` |
| Personas / CV fixtures | `fixtures/personas/` |
| Parser binaries | `services/api/tests/fixtures/resume_parse/generalization/binaries/` |

---

## Reconciled engineering baseline (verified on disk)

| Claim | Verified |
| --- | --- |
| Parser generalization 11/11 | **Yes** — fixtures + `scripts/resume_parser_generalization_eval.py` |
| Real DOCX + 2-page PDF fixtures | **Yes** — `binaries/12_*.docx`, `13_*.pdf` + `test_resume_parse_binaries.py` |
| Suggestion mutes + analyze `muted_items` test | **Yes** — `test_suggestion_mute_diff.py` |
| Seed skill provenance (no title-only invent) | **Yes** — `app/modules/jobs/seed_skills.py` + entrypoint |
| Match-1.0 frozen | **Yes** — `MATCH_ALGORITHM_VERSION`, `W["required_skills"]=0.28` |
| Maestro YAML present | **Yes** — `apps/mobile/.maestro/*.yaml` |
| Maestro/native executed | **No** at baseline (tools missing) |
| Hardening recommendation INTERNAL BETA | **Yes** — report on disk |

---

## Host environment at baseline

| Tool | Status |
| --- | --- |
| macOS | 27.2.1 arm64 |
| Node / pnpm / uv | 22.22.0 / 9.15.0 / 0.13.5 |
| Docker CLI | Present; **daemon not running** (`docker.sock` missing) |
| Java (`java`) | Formula `openjdk` installed; **runtime not on PATH** |
| Android SDK / adb / emulator | **Missing** |
| Maestro | **Missing** |
| Xcode.app | **Missing** — only Command Line Tools; **no simctl** |
| Disk free | ~**11 GiB** (tight for large system images) |
| Env secrets files | `.env.docker` only under root (do not overwrite) |

---

## Working functionality (must preserve)

- Candidate routes inventory (`apps/mobile/lib/navigation/mobile-routes.ts`)
- Discover swipe + buttons + undo; Saved/Applications tabs
- Resume parse → confirm facts → RI v2 → mute/reject
- Job-specific RI + tailoring (evidence / request_input)
- Match explanations; assisted apply PREPARE → human confirm
- Billing/push **honesty** (`allowQaEntitlements` false when `!__DEV__`; remote push rolling-out copy)
- Employer APIs and web surfaces (do not remove)
- Rate limiting (re-enable for real runs; CI may disable)

---

## Known defects / incomplete (entering final completion)

| ID | Severity | Item |
| --- | --- | --- |
| B1 | P0 | Native device/emulator journeys not executed |
| B2 | P0 | StoreKit / Play Billing not wired |
| B3 | P0 | APNs/FCM / expo-notifications not wired |
| B4 | P0 | Production OAuth not connected |
| B5 | P0 | No EAS / iOS bundle id / Android applicationId |
| B6 | P0 | Docker daemon down — local full stack blocked until started |
| B7 | P1 | No git remote — CI badge / Actions unverified |
| B8 | P1 | VoiceOver/TalkBack not run |
| B9 | P1 | Two-column PDF reconstruction / OCR out of scope |
| B10 | P2 | Large uncommitted delta on `main` |

---

## Release blockers (commercial)

Same as hardening report: IAP, push credentials, OAuth apps, App Store Connect / Play Console, full Xcode for iOS Simulator, store listing/legal.

---

## Test commands (local)

```bash
# API
cd services/api && uv sync && uv run pytest -q --tb=short

# Parser corpus
python3 scripts/resume_parser_generalization_eval.py

# Mobile
cd apps/mobile && pnpm typecheck && pnpm test

# Web
cd apps/web && pnpm exec tsc --noEmit

# Compose stack (when Docker Desktop running)
docker compose --env-file .env.docker up -d --build postgres redis typesense api worker
curl -s http://127.0.0.1:8000/api/v1/health
```

---

## Local development commands

See `README.md` and `docs/docker-mac.md`. Metro: `cd apps/mobile && pnpm start`.

---

## Required external credentials (placeholders — do not invent)

| Integration | Needed |
| --- | --- |
| App Store / Play + RevenueCat (or native IAP) | Store sandbox |
| APNs `.p8` + FCM google-services | Push |
| Google / Apple OAuth client IDs | Social login |
| Email ESP (Resend etc.) | Transactional mail |
| Production JWT / webhook secrets | Prod only |

---

## Files that must not be overwritten

- `.env`, `.env.local`, `.env.docker` (and any user secrets)
- `backups/`
- Uncommitted user work (entire dirty tree)
- Production credentials if ever present

---

## Files that must not be claimed as device evidence yet

- Maestro runs, Simulator/Emulator screenshots — **create only after real execution**

---

## Next stage

STAGE B — start Docker if possible; link Java; install Android SDK + Maestro; document in `LOCAL_DEVICE_LAB_SETUP.md`. iOS Simulator blocked until full Xcode is installed by the human.
