# Responsive & Cross-Browser Report

## Executed

| Surface | Viewport / engine | Result |
| --- | --- | --- |
| Web `/` | Cursor Chromium desktop | PASS — hero + CTAs readable (`web-home.png`) |
| Web `/signup` `/login` `/pricing` `/product` | Chromium | PASS |
| Web Firefox / WebKit | — | **NOT TESTED** |
| Web 320–430 mobile widths | — | **NOT TESTED** (no device emulation pass this run) |
| Expo candidate UI | `:8081` | **BLOCKED** — blank document / empty a11y tree (`expo-web-blank.png`) |
| Native iOS/Android | — | **NOT TESTED** |

## Design notes from marketing web

- Large brand-first hero; no hard-coded US$ on pricing (store copy) — aligns with design rules.  
- Candidate interactive flows are **not** on web; marketing correctly defers to Expo.

## Gaps

Full responsive matrix (320×568 … 1920×1080) and multi-browser swipe/forms require a working Expo client (Simulator or Playwright against bundled web once blank-page root cause is fixed).
