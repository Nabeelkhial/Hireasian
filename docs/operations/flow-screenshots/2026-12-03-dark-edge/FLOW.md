# Candidate dark-mode / edge UX flow — Expo web smoke (2026-12-03)

**Runtime:** Expo web `http://127.0.0.1:8081` + API `http://127.0.0.1:8000`  
**Theme:** Browser `prefers-color-scheme: dark` (fixed `useColorScheme.web.ts` to honor OS/browser scheme)  
**Device chrome:** 390×844 emulation  
**Auth:** Profile/settings showed hydrated candidate; Discover/Applications/Saved often hit `Failed to fetch` in this smoke (session hydrate race on web). UI theme still verified.  
**Device/Simulator:** Not run

## Sequence

| # | Screen | File |
| ---: | --- | --- |
| 1 | Welcome (dark) | `01-welcome.png` |
| 2 | Onboarding basics | `02-onboarding-basics.png` |
| 3 | Discover (DataState offline/error) | `03-discover.png` |
| 4 | Applications (DataState error + retry) | `04-applications.png` |
| 5 | Saved (DataState error + retry) | `05-saved.png` |
| 6 | AI Career hub | `06-career.png` |
| 7 | Profile hub | `07-profile.png` |
| 8 | Paywall (lab honesty + restore) | `08-paywall.png` |
| 9 | Payment failed (new) | `09-payment-failed.png` |
| 10 | Settings | `10-settings.png` |
| 11 | Notifications empty | `11-notifications.png` |
| 12 | Notification preferences (honest push) | `12-notif-prefs.png` |
| 13 | Job report + free-text + scam warning | `13-job-report.png` |
| 14 | Purchased confirmation | `14-purchased.png` |
