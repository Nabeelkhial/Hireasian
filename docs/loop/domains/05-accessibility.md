# 05 Accessibility

10/10 means a VoiceOver user can find a job, swipe (with buttons) and finish an application, and
everyone can read every screen at the largest Dynamic Type size.

## What 10 looks like
- Every Pressable has `accessibilityRole` and a label; decorative views are hidden.
- Swipe actions have button equivalents with labels.
- Contrast at least 4.5:1 for text (3:1 large) in light and dark.
- Layouts survive the largest text size without clipping.
- Focus order is logical; modals trap focus; toasts are announced.

## How to look
1. grep `Pressable` / `PressScale` without `accessibilityLabel` or `accessibilityRole`.
2. In the simulator, set the largest text size (Settings > Accessibility > Display & Text Size)
   and screenshot every tab.
3. Check token contrast pairs with a small script over `@hireasian/tokens`.
4. Use the `design:accessibility-review` skill on the screen of the tick.

## Open gaps
- Done 2026-12-09: every pressable with onPress has a role (PressScale defaults to "button").
- Done 2026-12-09: no icon-only pressable lacks a label; the Today "Resume strength" card now reads
  "Resume strength N out of 100. Open details" instead of every meter.
- Done 2026-12-09 (audit, no change): Saved, Applications and the autonomous queue use JobListRow, read
  as one button "title, company · fit · location · age"; Applications cards say "title at company,
  status"; remove buttons have their own label. Not yet heard on a device with VoiceOver.
- Done 2026-12-09: all text/background token pairs pass 4.5:1 in light and dark (test in packages/tokens/src/colors.test.ts).
- Done 2026-12-09: 19 hard-coded hex colors audited; every text pair passes 4.5:1 (lowest: white on
  jade tab pill 5.3, idle tab label on dark 5.71, paywall kicker 9.97). Rest are shadows and the dark hero.
- Done 2026-12-09 (code): no allowFontScaling={false} anywhere, so text scales. Tab bar labels (fixed
  64pt bar) were 11px with no cap: now 12px and maxFontSizeMultiplier 1.2, like iOS tab bars.
  Sub-12px text raised to 12 on paywall (2) and dashboard week labels.
- Left for the OpenUI session: components/openui/AssistantScreen.tsx disclaimer is 11px.
- Largest Dynamic Type size: still not seen on a device (needs a signed-in simulator).
- Done 2026-12-09: Discover filter chips were 36pt tall; now 44pt.
