# 02 Visual design and UI

10/10 means a designer at a top consumer app would ship it unchanged: consistent tokens, a clear
hierarchy, one accent per screen, nothing misaligned, cramped or generic.

## What 10 looks like
- Every screen matches its reference in `design/screens-v2/manifest.json` (status "target" exactly;
  "baseline" screens restyled to the system).
- Only colors from `useThemeColors()` / `@hireasian/tokens`; dark mode correct on every screen.
- Typography scale used consistently; tabular numbers for data; no text under 12px.
- Icons only from `components/ui/Icon`. No placeholder art, no raw HTML or entities in text.
- Spacing on the 4pt grid; touch targets at least 44x44.

## How to look
1. Screenshot each route in light and dark (`set_appearance`). Compare to the manifest PNG side by side.
2. grep `apps/mobile` for hex colors, `fontSize:` literals, `expo-symbols`, and inline magic numbers.
3. Use the `impeccable:impeccable` or `design:design-critique` skill on the worst screen of the tick.

## Open gaps
- `app/autonomous-apply/index.tsx` (manifest 27) is a "baseline": restyle to the system (cards with
  status pill, primary action, no developer lists).
- Assisted apply toolbar and facts sheet: check against the design system.
- Dark mode, code audit 2026-12-09: Applied, application detail and assisted all style from
  useThemeColors(); only fixed colors are the modal scrim and the always-dark hero card. Still not seen on device.

## Don't
- Don't invent a new visual language. Extend the existing tokens and components.
