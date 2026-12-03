# Phase 2 — Unified design system

**Status:** In progress (foundations landed this tick)  
**Depends on:** [MOBBIN_SYNTHESIS](../design-research/MOBBIN_SYNTHESIS.md) · [REPO_DESIGN_AUDIT](../REPO_DESIGN_AUDIT.md) · [BACKEND_DEPENDENCIES](../BACKEND_DEPENDENCIES.md)

---

## Shipped

### Tokens (`design/tokens/` + `@hireasian/tokens`)
- Light jade/paper **unchanged** as default (`paper` `#F6F4EF`).
- **Dark roles** via `[data-theme="dark"]` + `colorsDark` / `themeColors("dark")` — obsidian `#0B0D12`, slate `#12161F` / `#191F2C`.
- **Motion:** `easing.enter`, `duration.stagger|wordMask|scoreSweep`, `spring.snappy|gentle|press|parallax` (parallax = stiffness 180 / damping 24).
- **Type:** `letterSpacing.display` `-0.025em`, `.tabular-nums` utility.
- Tailwind preset + CSS copies synced.

### Expo motion
- `SPRING_PARALLAX` / `SPRING_GENTLE` + score/stagger durations in `apps/mobile/lib/motion/easing.ts`.

### Primitives
| Primitive | Mobile | Web |
| --- | --- | --- |
| `MatchPill` | `components/ui/MatchPill.tsx` | `components/ui/MatchPill.tsx` |
| `ScoreRing` | View-based (no `react-native-svg` yet) | SVG stroke-dashoffset |
| `DataState` | empty/error/offline + Retry | Existing employer `DataStates` |

---

## Still Phase 2 / polish

- [x] Wire `data-theme` via `ThemeProvider` (light default + system/dark)
- [x] Expo `useThemeColors()` helper (`lib/theme/colors.ts`)
- [x] `react-native-svg` ScoreRing + `expo-sensors` / `expo-haptics`
- [ ] Shared PressScale / sheet / toast primitives parity web↔mobile
- [ ] Explicit theme toggle control in settings UI

## Phase 3 kickoff (this run)

- [x] Mobile welcome: gyro 3-plane parallax + global city demos + haptic CTA
- [x] Web hero: cursor ±6° tilt + word-mask reveal (`HeroParallax`)
- [ ] Compress onboarding to 3–4 high-momentum steps

---

## Honesty

- Inline RI word-diff / mute-rule UI remains **blocked** (see BACKEND_DEPENDENCIES).
- Paywall still uses store placeholder prices — no hard-coded US$9.99.
- Employer Kanban polish is **web Phase 6**, not Expo.
