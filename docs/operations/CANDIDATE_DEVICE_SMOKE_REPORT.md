# Candidate device smoke report

**Date:** 2026-12-03  
**Distinction:** This report separates **automated** results from **real-device** verification.

---

## Automated (this machine)

| Check | Result |
| --- | --- |
| `apps/mobile` `tsc --noEmit` | **Pass** (exit 0) |
| `apps/mobile` Vitest | **Pass** — 14 files, **57** tests |
| API subset pytest (swipes, saved, applications, entitlements, notifications, billing) | **Pass** — **18** tests |
| Maestro / Detox / Expo Go device run | **Not executed** |
| iOS Simulator / Android Emulator UI smoke | **Not executed** |
| Physical device push / IAP | **Not executed** |

---

## Real-device verification

| Platform | Status | Notes |
| --- | --- | --- |
| iOS device | **Not run** | No device session in this completion pass |
| Android device | **Not run** | No device session in this completion pass |
| Expo web | **Not run** this pass | Prior Loop2 covered marketing web only |

**Do not treat candidate product as device-verified.**

---

## Recommended smoke script (human / next session)

1. Cold start → Welcome (reduced motion + normal).  
2. Onboarding 1–4 with resume fixture from `fixtures/personas/`.  
3. Discover: interested / pass / priority / undo.  
4. Job detail → Prepare → meter → preview → assisted (stop before external submit if needed).  
5. Applications confirm Applied dialog.  
6. Lab paywall activate → purchased (dev flag only).  
7. Notifications inbox + prefs toggles.  
8. Settings export + cancel delete.  
9. Toggle OS dark mode through Today / Discover / Apply.  
10. Confirm employer JWT still routes to employer-web.

Record screenshots + build numbers when run.
