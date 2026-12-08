#!/usr/bin/env bash
# Run HireAsian candidate Maestro flows on Android (physical device preferred).
# Modes:
#   APP_MODE=standalone (default) — APK com.hireasian.candidate (EAS profile e2e-android)
#   APP_MODE=expogo — Expo Go + Metro (EXPO_URL, reverse 8081/8082)
#     Start Metro with beta-honest flags (04 asserts no lab unlocks):
#     EXPO_PUBLIC_API_URL=http://10.0.2.2:8000 EXPO_PUBLIC_ALLOW_QA_ENTITLEMENTS=0 npx expo start --port 8082
#
# Usage:
#   ./scripts/run-maestro-android.sh
#   APP_MODE=expogo EXPO_URL=exp://127.0.0.1:8082 ./scripts/run-maestro-android.sh
#   APK=/path/to/app.apk ./scripts/run-maestro-android.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MOBILE="$ROOT/apps/mobile"
OUT="$ROOT/docs/operations/maestro-runs/latest"
AVD_NAME="${AVD_NAME:-hireasian_api34}"
APP_MODE="${APP_MODE:-standalone}"
API_URL="${API_URL:-http://127.0.0.1:8000}"
EXPO_URL="${EXPO_URL:-exp://127.0.0.1:8082}"
METRO_PORT="${METRO_PORT:-8082}"

export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
# ponytail: Maestro 2 needs Java 17+; macOS default java is often older.
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk}"

export PATH="${JAVA_HOME}/bin:${HOME}/.maestro/bin:${ANDROID_HOME}/platform-tools:${ANDROID_HOME}/emulator:${PATH}"

mkdir -p "$OUT"
exec > >(tee "$OUT/runner.log") 2>&1

echo "== HireAsian Maestro Android =="
echo "APP_MODE=$APP_MODE  $(date -u +%Y-%m-%dT%H:%M:%SZ)"
df -h / | tail -1 || true

if ! command -v maestro >/dev/null 2>&1; then
  echo "ERROR: maestro not on PATH (install: curl -Ls https://get.maestro.mobile.dev | bash)"
  exit 127
fi
if ! command -v adb >/dev/null 2>&1; then
  echo "ERROR: adb not on PATH (set ANDROID_HOME)"
  exit 127
fi

adb start-server >/dev/null

pick_device() {
  adb devices | awk '/\tdevice$/{print $1; exit}'
}

SERIAL="$(pick_device || true)"
STARTED_EMU=0
EMU_PID=""

if [[ -z "$SERIAL" ]]; then
  echo "No physical/USB device — booting AVD $AVD_NAME (low-RAM headless)..."
  if ! command -v emulator >/dev/null 2>&1; then
    echo "ERROR: emulator binary not found"
    exit 1
  fi
  pkill -9 -f "qemu-system-aarch64.*${AVD_NAME}" 2>/dev/null || true
  sleep 1
  emulator -avd "$AVD_NAME" \
    -no-snapshot-load -no-snapshot-save \
    -no-window -no-audio -no-boot-anim \
    -gpu swiftshader_indirect \
    -memory "${EMU_MEMORY:-1536}" \
    -cores "${EMU_CORES:-2}" \
    -port 5554 \
    >"$OUT/emulator.log" 2>&1 &
  EMU_PID=$!
  STARTED_EMU=1
  echo "emulator_pid=$EMU_PID"
  for i in $(seq 1 90); do
    if ! kill -0 "$EMU_PID" 2>/dev/null; then
      echo "ERROR: emulator exited early — see $OUT/emulator.log"
      tail -40 "$OUT/emulator.log" || true
      exit 1
    fi
    st=$(adb devices 2>/dev/null | awk '/emulator-5554/{print $2}')
    boot=$(adb -s emulator-5554 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
    echo "boot_wait t=$i state=$st boot=$boot"
    if [[ "$st" == "device" && "$boot" == "1" ]]; then
      SERIAL=emulator-5554
      break
    fi
    sleep 3
  done
  if [[ -z "$SERIAL" ]]; then
    echo "ERROR: emulator did not become ready"
    exit 1
  fi
else
  echo "Using connected device: $SERIAL"
fi

adb -s "$SERIAL" shell svc power stayon true 2>/dev/null || true
adb -s "$SERIAL" shell settings put global window_animation_scale 0
adb -s "$SERIAL" shell settings put global transition_animation_scale 0
adb -s "$SERIAL" shell settings put global animator_duration_scale 0

adb -s "$SERIAL" reverse tcp:8000 tcp:8000
if [[ "$APP_MODE" == "expogo" ]]; then
  adb -s "$SERIAL" reverse "tcp:${METRO_PORT}" "tcp:${METRO_PORT}"
  adb -s "$SERIAL" reverse tcp:8081 tcp:8081 || true
fi
adb -s "$SERIAL" reverse --list || true

if [[ "$APP_MODE" == "standalone" ]]; then
  APP_ID="${APP_ID:-com.hireasian.candidate}"
  if [[ -n "${APK:-}" && -f "$APK" ]]; then
    echo "Installing APK: $APK"
    adb -s "$SERIAL" install -r -t "$APK"
  fi
  if ! adb -s "$SERIAL" shell pm path "$APP_ID" 2>/dev/null | grep -q apk; then
    echo "ERROR: package $APP_ID not installed."
    echo "  Build: cd apps/mobile && eas build -p android --profile e2e-android"
    echo "  Or:    APK=/path/to.apk $0"
    echo "  Fallback Expo Go: APP_MODE=expogo $0"
    exit 2
  fi
else
  APP_ID="${APP_ID:-host.exp.exponent}"
  if ! adb -s "$SERIAL" shell pm path "$APP_ID" 2>/dev/null | grep -q apk; then
    echo "ERROR: Expo Go ($APP_ID) not installed on device"
    exit 2
  fi
fi

echo "API health:"
curl -sf "${API_URL%/}/api/v1/health" || curl -sf "http://127.0.0.1:8000/api/v1/health" || echo "(API not reachable — flows may fail)"

FLOWS=(
  01-welcome-onboarding.yaml
  02-discover-swipe-save.yaml
  03-match-tailor-apply.yaml
  04-dark-mode-edge.yaml
)

PASS=0
FAIL=0
SUMMARY="$OUT/summary.txt"
: >"$SUMMARY"
echo "APP_MODE=$APP_MODE APP_ID=$APP_ID SERIAL=$SERIAL" >>"$SUMMARY"

cd "$MOBILE"
for flow in "${FLOWS[@]}"; do
  name="${flow%.yaml}"
  CLEAR_STATE=false
  [[ "$flow" == 01-* ]] && CLEAR_STATE=true
  echo ""
  echo "---- $flow (CLEAR_STATE=$CLEAR_STATE) ----"
  set +e
  maestro test \
    -e "APP_ID=$APP_ID" \
    -e "APP_MODE=$APP_MODE" \
    -e "API_URL=$API_URL" \
    -e "EXPO_URL=$EXPO_URL" \
    -e "CLEAR_STATE=$CLEAR_STATE" \
    -e "BETA_CANDIDATE_EMAIL=${BETA_CANDIDATE_EMAIL:-beta.maestro.e2e@example.com}" \
    -e "BETA_CANDIDATE_PASSWORD=${BETA_CANDIDATE_PASSWORD:-MaestroSmoke99}" \
    --debug-output "$OUT/debug-$name" \
    ".maestro/$flow" \
    2>&1 | tee "$OUT/${name}.log"
  ec=${PIPESTATUS[0]}
  set -e
  if [[ $ec -eq 0 ]]; then
    echo "PASS $flow" | tee -a "$SUMMARY"
    PASS=$((PASS + 1))
  else
    echo "FAIL $flow (exit $ec)" | tee -a "$SUMMARY"
    FAIL=$((FAIL + 1))
  fi
  adb -s "$SERIAL" exec-out screencap -p >"$OUT/${name}.png" 2>/dev/null || true
done

echo ""
echo "RESULT pass=$PASS fail=$FAIL" | tee -a "$SUMMARY"
echo "Artifacts: $OUT"

if [[ "$STARTED_EMU" -eq 1 && -n "$EMU_PID" ]]; then
  echo "Leaving emulator running (pid $EMU_PID). Stop with: adb -s emulator-5554 emu kill"
fi

[[ "$FAIL" -eq 0 ]]
