# Candidate app polish (plan D)

Candidate-only Expo pass: theme roots → Discover swipe/chrome → apply meter + paywall honesty. No 6→5 tab IA change. No Emp* / employer web work.

## Theme roots

- Shared primitives (`Button`, `DataState`, `MatchPill`, `ScoreRing`) and tab/stack shells read `useThemeColors()`.
- `useThemedStyles` / `swipeCardShadow` / `welcomeCardShadow` in `apps/mobile/lib/theme/colors.ts`.
- Onboarding step inputs/chips use themed StyleSheet factory; Welcome deck card shadow uses jade/dark tokens (no hard-coded `#04281E`).

## Discover swipe + chrome

- Swipe cards use `shadow.swipeCard`-equivalent elevation via `swipeCardShadow`.
- Deck: next-card entrance spring `0.96 → 1` on advance; **PRIORITY** stamp on upward drag (with button twin); `useReducedMotion` honored.
- Discover header: **Edit preferences** → Profile. Feed empty and in-deck empty share widen / clear / refresh CTAs.

## Apply + paywall

- Apply screen surfaces remaining prep capacity (`X of Y left today`) from session entitlements; blocked primary routes to paywall and says what’s missing.
- Paywall keeps quarterly / yearly / diamond; honesty helpers (`paywallModeLabel`, `purchaseHonestyLine`); no Plus/trial invent.
- `/purchased` success modal after lab/store activate — no fake IAP.

## Verify

- `pnpm exec tsc --noEmit` in `apps/mobile` (clean at polish land).

## Spot-check

- [ ] Welcome / onboarding in dark scheme
- [ ] Discover swipe + PRIORITY + Undo
- [ ] Apply gate → paywall → purchased (lab)
