# Local Device Lab Setup

**Host:** macOS 27.2.1 arm64 (`MacBook-Pro-3.local`)  
**Updated:** 2026-12-04  
**Scope:** Local QA only — no production deploy.

---

## Installed / configured this session

| Tool | Version / path | Notes |
| --- | --- | --- |
| OpenJDK | 24.0.2 (`/opt/homebrew/opt/openjdk`) | Export `JAVA_HOME` + PATH |
| Maestro | 2.13.0 (`~/.maestro/bin`) | Installer: `curl https://get.maestro.mobile.dev \| bash` |
| Android cmdline-tools | Homebrew cask `android-commandlinetools` | SDK root: `/opt/homebrew/share/android-commandlinetools` |
| Android platform-tools | adb 37.0.3 | Under `$ANDROID_HOME/platform-tools` |
| Android build-tools | 34.0.0 | Installed |
| Android platform | android-34 | Installed |
| Emulator binary | Present under `$ANDROID_HOME/emulator` | |
| System image `android-34;google_apis;arm64-v8a` | Installing / verify before AVD | Disk ~9–11 GiB free — monitor |
| Docker Desktop | App present; daemon was down at baseline | `open -a Docker` then wait for `docker info` |
| Xcode.app / simctl | **Not available** | Only Command Line Tools — **iOS Simulator BLOCKED** |

---

## Environment exports (zsh)

```bash
export JAVA_HOME="/opt/homebrew/opt/openjdk"
export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
```

---

## Android packages

```bash
# Licenses (CI-style hashes already written under $ANDROID_HOME/licenses)
android sdk install platform-tools
android sdk install build-tools\;34.0.0
android sdk install platforms\;android-34
android sdk install system-images\;android-34\;google_apis\;arm64-v8a

# AVD (after image fully unzipped — no `.installer` leftover)
echo no | avdmanager create avd \
  -n hireasian_api34 \
  -k "system-images;android-34;google_apis;arm64-v8a" \
  -d pixel_6 --force
```

Start emulator:

```bash
emulator -avd hireasian_api34 -netdelay none -netspeed full &
adb wait-for-device
adb devices
```

---

## Expo / app

```bash
cd apps/mobile
# Bundle id / package: com.hireasian.candidate (app.json)
# EAS profiles: eas.json (development / preview / production)
# Replace extra.eas.projectId before cloud EAS builds.

pnpm start          # Metro
pnpm android        # when emulator/device attached
# iOS: requires full Xcode — currently blocked on this host
```

API for device/emulator (Mac host loopback from emulator):

```text
EXPO_PUBLIC_API_URL=http://10.0.2.2:8000   # Android emulator → host
# Physical device: use LAN IP of the Mac
```

---

## Maestro

```bash
export PATH="$PATH:$HOME/.maestro/bin"
maestro -v
cd apps/mobile
# Ensure Expo Go or dev client running with APP_ID
maestro test -e APP_ID=host.exp.Exponent .maestro/
# Or after custom build:
maestro test -e APP_ID=com.hireasian.candidate .maestro/
```

Flows: `01-welcome-onboarding`, `02-discover-swipe-save`, `03-match-tailor-apply`, `04-dark-mode-edge`.

---

## API / stack

```bash
# Prefer Docker when daemon is up:
docker compose --env-file .env.docker up -d --build postgres redis typesense api worker
curl -s http://127.0.0.1:8000/api/v1/health

# Live candidate journey (lab):
python3 scripts/final_candidate_api_journey.py
```

---

## Known limitations

1. **iOS Simulator** requires human install of full **Xcode** from the App Store (admin + license).
2. **Disk pressure** (~10 GiB free) — avoid multiple system images; clean `~/.android/avd` junk if needed.
3. **EAS projectId** placeholder — human must create Expo project.
4. **Store / push / OAuth** credentials not present — honesty mode only.
5. Do not claim native journey PASS until emulator/device run produces screenshots + Maestro logs under `docs/operations/final-completion/`.

---

## Reproducibility checklist

- [ ] `java -version`
- [ ] `maestro -v`
- [ ] `adb version`
- [ ] `emulator -list-avds` shows `hireasian_api34`
- [ ] `curl http://127.0.0.1:8000/api/v1/health`
- [ ] Metro starts; app launches on emulator
- [ ] Maestro flow 01 exits 0
