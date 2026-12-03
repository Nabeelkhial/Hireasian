# Phase 18 — Native SecureStore device verification

**Updated:** 2026-12-02  
**Scope:** Close native mobile session-persistence verification gap  
**AI:** **DEFERRED BY FOUNDER** — no provider calls  
**Production:** Final audit **not** run; readiness **not** declared

## Verdict

**BLOCKED** — no iOS Simulator and no Android emulator/device available on this operator machine. Native SecureStore persistence, relaunch restoration, and force-close behaviour are **not** simulator-tested and **not** physical-device-tested.

Unit/code inspection completed. Existing mobile tests remain green. Authentication architecture **unchanged**.

---

## Phase 0 — Environment audit

| Tool | Status |
| --- | --- |
| Full Xcode (`/Applications/Xcode.app`) | **Missing** |
| Active developer dir | `/Library/Developer/CommandLineTools` only |
| `xcodebuild` / `simctl` | Unavailable (`simctl` not a developer tool on this path) |
| Android Studio | **Missing** |
| Android SDK (`~/Library/Android/sdk`) | **Missing** |
| `adb` | **Missing** (`ANDROID_HOME` / `ANDROID_SDK_ROOT` unset) |
| Expo CLI (via pnpm) | Present — `expo` 58.1.22 |
| Node | v22.22.0 |
| Expo Metro `:8081` | Healthy (HTTP 200) — **web** target only in current process |
| API `:8000` / web `:3000` | Healthy — not restarted |

**Simulator chosen:** none (none available).

### Exact operator setup required (do not claim success until done)

**Option A — iOS Simulator (preferred for Keychain / SecureStore)**

1. Install **full Xcode** from the Mac App Store (not Command Line Tools alone).  
2. Open Xcode once → accept license → install additional components.  
3. `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`  
4. Confirm: `xcrun simctl list devices available` shows at least one iPhone.  
5. From `apps/mobile`:  
   `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000 pnpm exec expo start --ios`  
   (or `expo run:ios` if a native project build is required).  
6. Re-run Phase 18 Phases 2–5 on that simulator.

**Option B — Android emulator**

1. Install **Android Studio**.  
2. Install Android SDK + Platform Tools; set `ANDROID_HOME`.  
3. Create/start an AVD; confirm `adb devices` lists an emulator.  
4. From `apps/mobile`:  
   `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000 pnpm exec expo start --android`  
   (use host LAN IP if using a physical device).  
5. Re-run Phase 18 Phases 2–5.

**Not installed in this phase:** Xcode, Android Studio, SDKs (large installs deferred per brief — reported missing only).

---

## Phase 1 — Session implementation inspection

| Concern | Finding |
| --- | --- |
| Native SecureStore | `apps/mobile/lib/secure-storage.ts` → `expo-secure-store` when `Platform.OS !== "web"` |
| Web path | `sessionStorage` only (not AsyncStorage) |
| Access / refresh keys | `hireasian.access.v1` / `hireasian.refresh.v1` via secure storage |
| Candidate meta | AsyncStorage `hireasian.session.meta.v1` — **profile only**, not tokens |
| Legacy migration | One-time move of tokens from AsyncStorage `hireasian.session.v1` → SecureStore, then delete legacy |
| Tokens in ordinary AsyncStorage today | **No** (prefs/notifications only) |
| Access-token lifecycle | In-memory Zustand + SecureStore persist; `api.ts` attaches Bearer |
| Refresh rotation | `auth-refresh.ts` posts refresh → `setSession(access, candidate, refresh)` |
| Single-flight refresh | Shared `inflightRefresh` promise — **unit-tested** |
| 401 API retry | Single refresh attempt then clear session — no refresh loop on `/auth/refresh` |
| Logout cleanup | Deletes secure keys + meta; best-effort `POST /api/v1/auth/logout` with refresh |
| Expired/revoked refresh | Non-OK refresh → `clearSession` — **unit-tested** for 401 / missing token |
| Network error during refresh | `catch` clears session (aggressive offline behaviour; **not** simulator-verified) |
| Token logging | Refresh path documents “Never logs token values”; inspection found no token `console.log` |

**Architecture change:** none.

---

## Phases 2–4 — Native launch / persistence / failure tests

| Phase | Status |
| --- | --- |
| 2 Native app launch on simulator | **BLOCKED** |
| 3 Session persistence (force-close / relaunch / refresh / logout) | **BLOCKED** |
| 4 Failure tests on device | **BLOCKED** |

No screenshots from native runtime (none launched).

---

## Phase 5 — Evidence classification

| Item | Classification |
| --- | --- |
| SecureStore integration code | Inspected |
| Single-flight refresh / clear on 401 / no refresh token | **Unit-tested** |
| Mobile Vitest suite | **Unit-tested** — 21 passed |
| Mobile typecheck | exit 0 |
| Native SecureStore invoked on iOS/Android | **Not verified** |
| Force-close → relaunch restoration | **Not verified** |
| Refresh rotation on device | **Not verified** |
| Logout cleanup on device | **Not verified** |
| Simulator-tested | **No** |
| Physical-device-tested | **No** |

### Acceptance checklist (target state)

| Criterion | This pass |
| --- | --- |
| Native token persistence verified | **BLOCKED** |
| Relaunch restoration verified | **BLOCKED** |
| Refresh rotation verified | **BLOCKED** |
| Logout cleanup verified | **BLOCKED** |
| Failure handling verified (device) | **BLOCKED** (partial unit coverage only) |
| No secrets exposed | Code path: no token logging found; device logs **not** inspected |

---

## Remaining blockers

1. Install full **Xcode** or **Android Studio + SDK** on the operator Mac.  
2. Re-execute Phases 2–5 against a designated `.example.com` test candidate.  
3. Unrelated: Resend still empty; AI still deferred (out of Phase 18 scope).
