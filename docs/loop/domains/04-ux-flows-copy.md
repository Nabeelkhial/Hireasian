# 04 UX flows, states and copy

10/10 means every screen handles loading, empty, error, offline and signed-out states, every
error sits next to the action that failed and says what to do, and every sentence is short,
specific and true.

## What 10 looks like
- Every data screen uses `DataState` for all five states, with Retry on errors.
- All error text goes through `userFacingApiError`; never raw `e.message`, never "HTTP 500".
- Copy: no em dashes, no jargon ("adapter", "channel", "ATS"), fit is "fit" or "match".
- No dead ends: every empty state has an action.

## How to look
1. grep `apps/mobile` for `—`, `e.message`, `HTTP `, `Internal`, `adapter`, `channel`.
2. For each screen in `app/`, check it renders each of the five states (kill the API to test
   offline/error; sign out to test signed-out).
3. Use the `design:ux-copy` skill on the screen of the tick.

## Open gaps
- Done 2026-12-09: 429 copy no longer has an em dash (lib/api.ts, lib/apiErrors.ts).
- Assisted apply status pills ("Filled N fields · M need input") need a plain-language pass.
- Done 2026-12-09: welcome now says "Nothing is sent without your OK."; onboarding no longer claims every
  application needs approval before Applied (false with auto-apply) and lost its em dash.
- 2026-12-09: em dashes removed from settings, paywall, purchased, payment-failed, session-expired (15
  strings); "never a chance of being hired" reworded to "not a hiring prediction"; settings export error
  no longer shows raw e.message (now userFacingApiError). A wider grep finds ~84 lines with em dashes
  still in mobile (incl. multi-line JSX text).
- Earlier count: 64 user-facing strings in apps/mobile still contain an em dash (rule: none). Biggest: settings,
  paywall, purchased, payment-failed, session-expired, assisted, mock-interview. Rewrite per line
  (period or comma), one or two files per tick; `"—"` placeholders for empty values can stay.

## Don't
- Don't promise what the product doesn't do (no "applies anywhere", no guaranteed interviews).
