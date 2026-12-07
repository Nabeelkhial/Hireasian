# Native smoke runbook (Maestro)

**App:** `apps/mobile` (candidate-only)  
**Flows:** `apps/mobile/.maestro/*.yaml`  
**Runner:** `scripts/run-maestro-android.sh`

---

## Prerequisites

| Requirement | Notes |
| --- | --- |
| Maestro CLI | [Install](https://maestro.mobile.dev/getting-started/installing-maestro) (`maestro -v`) |
| API | `http://127.0.0.1:8000` (`adb reverse tcp:8000` — works for emulator + USB device) |
| Android | Physical device **or** AVD `hireasian_api34` |
| Build | Prefer **standalone** `e2e-android` APK; Expo Go is fallback only |

---

## Preferred: standalone APK (`APP_MODE=standalone`)

No Metro, no Expo Go, no developer menu.

### 1. Build the APK

```bash
cd apps/mobile
eas build -p android --profile e2e-android --local
# or cloud: eas build -p android --profile e2e-android
```

Profile (`eas.json` → `e2e-android`):

- `developmentClient: false`
- `android.buildType: "apk"`
- `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000` (pair with `adb reverse tcp:8000`)

Package id: **`com.hireasian.candidate`**

### 2. Run Maestro

```bash
# Physical device attached, or headless AVD if none:
APK=/path/to/app-e2e.apk ./scripts/run-maestro-android.sh

# Already installed:
./scripts/run-maestro-android.sh
```

Artifacts: `docs/operations/maestro-runs/latest/` (`summary.txt`, per-flow logs/screenshots, `runner.log`).

---

## Fallback: Expo Go (`APP_MODE=expogo`)

```bash
cd apps/mobile
# Metro for mobile (not --web)
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000 pnpm exec expo start --port 8082

# Other terminal:
APP_MODE=expogo \
  APP_ID=host.exp.exponent \
  EXPO_URL=exp://127.0.0.1:8082 \
  METRO_PORT=8082 \
  ./scripts/run-maestro-android.sh
```

Flows call `subflows/dismiss-expo-overlay.yaml` in `expogo` mode (Got it / Continue / back out of Reload·Go home / tap above sheet) and open `${EXPO_URL}?disableOnboarding=1`.

---

## Manual Maestro (without runner)

```bash
cd apps/mobile

# Standalone
maestro test -e APP_ID=com.hireasian.candidate -e APP_MODE=standalone .maestro/

# Expo Go
maestro test \
  -e APP_ID=host.exp.exponent \
  -e APP_MODE=expogo \
  -e EXPO_URL=exp://127.0.0.1:8082 \
  .maestro/
```

---

## Flow index

| File | Intent |
| --- | --- |
| `01-welcome-onboarding.yaml` | Welcome → onboarding step 1 (`CLEAR_STATE=true`) |
| `02-discover-swipe-save.yaml` | Discover swipe buttons → Saved |
| `03-match-tailor-apply.yaml` | Tailor / prepare / paywall honesty |
| `04-dark-mode-edge.yaml` | Dark mode + employer gate + paywall |
| `subflows/dismiss-expo-overlay.yaml` | Expo/RN overlay dismissal |
| `subflows/launch-for-mode.yaml` | `standalone` vs `expogo` launch |

---

## Dark mode

- **iOS Simulator:** flow uses Maestro `setDarkMode: enabled`.
- **Android:** runner leaves system theme alone; `04` uses Maestro `setDarkMode`. Optional: `adb shell uimode night yes`.

---

## Billing / push honesty during smoke

- Release / e2e builds: paywall primary CTA **Continue browsing**; no **Activate (lab)**.
- No hard-coded `US$9.99`.
- Notification prefs: **rolling out**, not OS permission granted.

---

## Recording results

Log: build number, `APP_ID`, `APP_MODE`, platform, pass/fail per YAML under `docs/operations/maestro-runs/latest/summary.txt`.  
Update `docs/operations/FINAL_DEVICE_TEST_REPORT.md` when a device session completes.
