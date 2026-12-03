# Visual QA — Loop 2

**Date:** 2026-03-12  
**Target:** Web hero @ ~desktop + 390×844; employer entry; dark theme

## Hero `/` (light)

- Brand first: HireAsian dominates.
- One composition: brand + headline + cities copy + CTA trio + theme/privacy footer.
- Theme toggle present (Light/Dark/System).
- Note: first paint may briefly hide word-mask lines until `entered` flips (~40ms) — acceptable; reduce-motion shows immediately.

## Hero `/` (dark) @390

- Dark tokens apply (`data-theme=dark`): paper/obsidian, jade CTAs readable.
- Headline + body contrast OK.
- Theme control shows Dark pressed.
- Screenshot: `loop2-hero-dark.png` (browser artifacts).

## Employer `/employer/login`

- Dark theme inherited from prior toggle — card readable, Sign in contrast OK.
- Pipeline Kanban/drawer not reachable without auth in this pass — code-path verified in loop1 P6; live DnD deferred to authenticated smoke.

## Issues fixed this tick

- Body gradients follow CSS variables for dark.
- Marketing ThemeToggle wired.
- Asia-only welcome/onboarding helper copy → global.

## Remaining (human / external)

- Authenticated employer pipeline browser pass.
- Expo device smoke (gyro/haptics) — not browser-automatable here.

## Loop2 completion

- Welcome + onboarding screens use `useThemeColors` for paper/ink/surfaces.
- Web `/talent` global positioning copy.
- Loop2 self-improving sleeper **stopped** (criteria met).
