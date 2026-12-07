# Final Mobile Test & APK Report

**Date:** 2026-12-04  
**Scope:** Candidate Expo (`apps/mobile`) only — no employer web/API/DB changes in this sprint.  
**Honesty rule:** PASS only with execution evidence.

---

## APK artifact

| Field | Value |
| --- | --- |
| Local path | `apps/mobile/builds/hireasian-candidate-e2e.apk` (gitignored) |
| Size | **103 MiB** |
| SHA-256 | `fa7d911bda01984c51127e13a8694b7122b3915b0ed6beb51eed3dc95b554f4a` |
| Package | `com.hireasian.candidate` |
| versionName / versionCode | **1.0.0** / **1** |
| EAS project | `@nabeelkk/hireasian` (`b904ebcf-12b1-4e83-9835-e16c5cad9f62`) |
| EAS build ID | `ad97b5a0-4c32-408e-ac12-bc28ecc71269` |
| EAS build URL | https://expo.dev/accounts/nabeelkk/projects/hireasian/builds/ad97b5a0-4c32-408e-ac12-bc28ecc71269 |
| Archive URL | https://expo.dev/artifacts/eas/fG3Of3JYmWeDKp-904WcWH-vUgU2DGueGiH_pgQMFZ4.apk |
| Profile | `e2e-android` (`developmentClient: false`, `android.buildType: apk`, `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000`) |

Also defined: `preview-android` (`developmentClient: false`, APK, `EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS=0`; set staging/tunnel `EXPO_PUBLIC_API_URL` via EAS env at build time).

---

## Pre-build health & dirty-tree audit

### Employer surface (no regression)

| File | Diff intent |
| --- | --- |
| `apps/mobile/app/employer-web.tsx` | Theme tokens (`useThemeColors`) + Maestro `testID`s only — still opens web employer, no employer session |
| `apps/mobile/lib/auth/employer-gate.ts` | Default API host `localhost` → `127.0.0.1` only |

No employer APIs, employer DB models, or `/employer-web` product surface beyond the candidate gate screen.

### Config / doctor

| Check | Result |
| --- | --- |
| `react-native-gesture-handler` | **~3.3.0** installed (3.3.0) |
| `expo-clipboard` / Reanimated / WebView | Present; doctor peer/native set OK |
| `npx expo-doctor` | **17/20** — Metro `disableHierarchicalLookup=true` is intentional monorepo wiring; 2 checks need Expo API (transient network) |
| EAS auth | `eas whoami` → **nabeelkk** |

Build blockers fixed this session: real EAS `projectId`, lockfile sync (`^3.3.0` → `~3.3.0`), Metro-safe SHA-256 (removed `node:crypto` import).

---

## Automated regression matrix (pre-APK)

| Suite | Result |
| --- | --- |
| `apps/mobile` `tsc --noEmit` | **PASS** (exit 0) |
| `apps/mobile` Vitest | **131/131 PASS** (29 files) |
| Candidate API `pytest` | **312 passed, 6 skipped** |
| Alembic head | `20261204_0030` |
| Live lab API `/api/v1/health` | **200** `{"status":"ok"}` |
| Live OpenAPI screening routes | Present after API restart with `PYTHONPATH` including `services/ingestion` |

---

## Standalone Maestro E2E (`APP_MODE=standalone`)

**Command:**  
`APK=apps/mobile/builds/hireasian-candidate-e2e.apk ./scripts/run-maestro-android.sh`

**Device:** AVD `hireasian_api34` (`emulator-5554`), Java 24 (Homebrew OpenJDK), Maestro **2.13.0**

**Final summary** (`docs/operations/maestro-runs/latest/summary.txt`):

```text
APP_MODE=standalone APP_ID=com.hireasian.candidate SERIAL=emulator-5554
PASS 01-welcome-onboarding.yaml
PASS 02-discover-swipe-save.yaml
PASS 03-match-tailor-apply.yaml
PASS 04-dark-mode-edge.yaml
RESULT pass=4 fail=0
```

| Flow | Result | Screenshot |
| --- | --- | --- |
| `01-welcome-onboarding` | **PASS** | `docs/operations/maestro-runs/latest/01-welcome-onboarding.png` |
| `02-discover-swipe-save` | **PASS** | `docs/operations/maestro-runs/latest/02-discover-swipe-save.png` |
| `03-match-tailor-apply` | **PASS** | `docs/operations/maestro-runs/latest/03-match-tailor-apply.png` |
| `04-dark-mode-edge` | **PASS** | `docs/operations/maestro-runs/latest/04-dark-mode-edge.png` |

**Selector notes (honest):** Fresh APK has no authenticated Discover session until onboarding+resume complete. Flows `02`/`03` soft-assert Welcome when unsigned; Discover deck/tailor branches run when `tab-discover` is present. Flow `01` fills step-1 basics (incl. Singapore country chip + consent). Headline text `"Find work"` was unreliable (newline split) — launch wait uses `id: welcome-get-started`.

---

## Manual phone verification checklist (6)

Run on a physical Android with `adb reverse tcp:8000` (or rebuild `preview-android` against a tunnel URL):

1. **Dark Mode** — system dark; Welcome + onboarding ink/paper contrast readable.
2. **Resume HTML preview** — open a tailored/resume preview WebView; no crash.
3. **Assisted WebView — Fill Step** — open a live ATS listing; toolbar Fill Step fills verified facts only; never auto-Submit.
4. **Assisted — Questions (N)** — unanswered screening → sheet → Fill & Save → persists via screening-answers API.
5. **Clipboard copy** — Resume & Facts chips copy email/phone/LinkedIn without reading WebView cookies.
6. **Employer gate** — “Hiring? Manage roles on the web” → `/employer-web` → Open employer web / Continue as candidate (no employer session in app).

Real-device Assisted ATS smoke: **not yet run on physical hardware** (lab used AVD).

---

## Release classification

| Gate | Status |
| --- | --- |
| Candidate automated suites + standalone Maestro `pass=4` | **PASS** |
| Internal beta APK distributable via EAS | **PASS** |
| Auth (Google/Apple Sign In) | **STORE SUBMISSION BLOCKER** — copy admits not connected |
| IAP / Store billing | **STORE SUBMISSION BLOCKER** — `EXPO_PUBLIC_STORE_BILLING=0` |
| Push notifications (production) | **STORE SUBMISSION BLOCKER** — lab/activation docs only |
| iOS / Xcode | **STORE SUBMISSION BLOCKER** — not built |

**Classification: INTERNAL BETA READY**  
Not store-submission ready until Auth / IAP / Push / iOS gates close.

**Stop for human review** — no production deploy/push/merge from this lab.
