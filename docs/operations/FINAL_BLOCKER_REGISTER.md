# Final Blocker Register

**Updated:** 2026-12-08 (completion graph loop)  
**Rule:** BLOCKED ≠ PASS. Independent work continued.

| ID | Sev | Area | Blocker | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| BLK-01 | P0 | Native iOS | Full Xcode.app missing (CLT only; no simctl) | Human — App Store Xcode | OPEN |
| BLK-02 | P0 | Native Android | System image installed (4.2G); AVD `hireasian_api34` created; **~5.5 GiB free** — emulator boot may fail until disk freed | Human free disk → boot emulator → Maestro | OPEN |
| BLK-03 | P0 | Docker | Daemon down after Desktop launch attempt | Human — start Docker Desktop | OPEN |
| BLK-04 | P0 | Billing | StoreKit/Play + RevenueCat credentials | Human + store accounts | OPEN |
| BLK-05 | P0 | Push | APNs/FCM + expo-notifications | Human credentials | OPEN |
| BLK-06 | P0 | Auth | Google/Apple OAuth client IDs | Human | OPEN |
| BLK-07 | P0 | Store packaging | EAS `projectId` still placeholder | Human Expo account | OPEN |
| BLK-08 | P1 | Git remote | `origin` = github.com/Nabeelkhial/Hireasian; CI runs on push to main | — | CLEARED 2026-12-08 |
| BLK-09 | P1 | A11y device | VoiceOver/TalkBack | Device lab after emulator | OPEN |
| BLK-10 | P2 | Git hygiene | Tree committed; Maestro artifacts git-ignored | — | CLEARED 2026-12-08 |
| BLK-11 | P1 | Maestro execution | Flows not run (no booted target) | After BLK-02 | OPEN |

## Cleared / improved this pass

| Item | Note |
| --- | --- |
| Maestro CLI | Installed 2.13.0 |
| Java on PATH | OpenJDK 24 via Homebrew |
| Android platform-tools / build-tools / platform 34 / emulator binaries | Installed |
| Candidate API journey | PASS with binary PDF |
| Employer API IDOR + verification lock | PASS |
| Mobile bundle id / eas.json scaffold | Landed (not store-live) |
