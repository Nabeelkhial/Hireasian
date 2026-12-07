# Final Device Test Report

**Date:** 2026-12-04  
**Honesty rule:** Native journeys are PASS only with execution evidence.

---

## Environment

| Item | Status |
| --- | --- |
| Disk free | **~38 GiB** |
| Maestro CLI | **2.13.0** |
| AVD `hireasian_api34` | **Created** — boots headless; host **16 GiB RAM** still causes mid-run offline/OOM under Expo Go + clearState |
| Expo Go | **58.0.6** (`host.exp.exponent`) installed on AVD |
| Standalone APK `com.hireasian.candidate` | **Not installed on lab AVD yet** — build via EAS profile **`e2e-android`** |
| API | **PASS** `/api/v1/health` |
| iOS Xcode | **BLOCKED** |

---

## Unblock work (this session)

| Change | Location |
| --- | --- |
| Expo overlay subflow | `apps/mobile/.maestro/subflows/dismiss-expo-overlay.yaml` |
| Dual launch (`APP_MODE=standalone` \| `expogo`) | `subflows/launch-*.yaml`; flows `01`–`04` |
| Default Maestro env | `APP_ID=com.hireasian.candidate`, `APP_MODE=standalone` |
| EAS APK profile (no dev client) | `apps/mobile/eas.json` → **`e2e-android`** |
| Low-RAM runner | `scripts/run-maestro-android.sh` → artifacts in `docs/operations/maestro-runs/latest/` |
| RNGH pin (prior) | `react-native-gesture-handler@~3.3.0` |

Mobile **`tsc --noEmit`**: clean. **Vitest**: 26 files / 124 tests passed.

---

## Maestro runs (evidence)

### Standalone (default)

```text
./scripts/run-maestro-android.sh
→ ERROR: package com.hireasian.candidate not installed.
  Build: eas build -p android --profile e2e-android
```

Honest: **not executed** until APK is built/installed.

### Expo Go fallback (`APP_MODE=expogo`)

```text
APP_MODE=expogo EXPO_URL=exp://127.0.0.1:8082 METRO_PORT=8082 ./scripts/run-maestro-android.sh
```

| Result | Evidence |
| --- | --- |
| **0/4 FAIL** | `docs/operations/maestro-runs/latest/summary.txt` |
| Overlay helpers ran | Optional Got it/Continue WARNED; point-tap COMPLETED (`*-onboarding.log` / `04` log) |
| Still blocked | Welcome “Find work” not stable under Expo Go + low-RAM emulator (bundle / overlay / device offline on `clearState`) |

Screenshots + logs: `docs/operations/maestro-runs/latest/`.

**Visual smoke (prior):** HireAsian welcome did render in Expo Go after RNGH 3.3 — not a Maestro PASS.

---

## How to get green (human)

1. **Build APK:** `cd apps/mobile && eas build -p android --profile e2e-android` (or `--local`).
2. **Prefer a physical Android device** (avoids AVD OOM).
3. Start API on `:8000`, then:

```bash
APK=/path/to/app.apk ./scripts/run-maestro-android.sh
```

4. Confirm `docs/operations/maestro-runs/latest/summary.txt` shows `pass=4 fail=0`.

See `docs/operations/NATIVE_SMOKE_RUNBOOK.md`.

---

## Classification

| Gate | Status |
| --- | --- |
| Tooling / AVD / Expo Go / runner / overlay subflows / e2e-android profile | **PASS** (landed) |
| Maestro suite green | **FAIL** — needs standalone APK or quieter host/device |
| iOS | **BLOCKED** |
| Recommendation | **INTERNAL BETA** until standalone Maestro is green |

**Stop for human review** — no production deploy/push/merge from this lab.
