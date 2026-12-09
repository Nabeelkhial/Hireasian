# HireAsian mobile: screen and motion reference for Claude Code

This folder holds pictures of every screen in the HireAsian mobile app (`apps/mobile`), every main state, and frame-by-frame strips of the key animations. Claude Code can open the PNGs directly. Pair it with the written prompts in the doc:
https://claude.ai/artifact/StGKdTnbzty7qr1fkXW58u

## Put it in the repo

Unzip to `design/screens-v2/` at the repo root, then add this line to `apps/mobile/CLAUDE.md`:

```text
Visual reference: design/screens-v2/manifest.json. Before changing a screen, open its PNG(s) and motion strip(s)
listed there and match them. Status "target" = build exactly as shown. Other statuses: follow the prompt id
in the doc and the note in the manifest.
```

## What's inside

| Path | What it is |
| --- | --- |
| `manifest.json` | One entry per screenshot: route, source file, prompt id in the doc, data/network state, status, note |
| `screens/NN-name.png` | What the phone shows (390x844 points, captured at 2x) |
| `screens/NN-name--full.png` | The same screen with all scrollable content expanded, for layout below the fold |
| `motion/NN-name.png` | 8 frames of one animation left to right, each labelled with its time offset (+ms) |
| `motion/NN-name.mp4` | The same animation as a short clip, for people (Claude Code reads the PNG strip) |
| `tokens.json` | Colour, type, spacing and radius tokens (same values as `packages/tokens`) |

Numbering: 01-10 sign-in and onboarding · 11-15 the five tabs · 17-26 jobs, resume and apply · 27-33 autonomous apply, career, interview · 34-45 notifications, paywall, resume tools, settings · 50s empty states · 60s errors · 70s offline · 80s loading.

## Status, in plain words

- **target (12 screens):** the premium redesign. Today, Discover, Applied, Saved, Profile, job detail, paywall and purchase success, plus their empty states. Build these exactly as shown.
- **baseline: restyle to its prompt (33 screens):** these work, but still have the older look (onboarding, resume tools, autonomous apply, career, settings and similar). Keep the content and behaviour, and restyle with the design system in the doc (neutral canvas, shadowed white cards, one dark hero, one jade accent, the shared Icon set, bigger tabular numbers). The prompt id in the manifest says which section to follow.
- **fix: see note (15 screens):** the screenshot shows a defect. Loading uses a logo spinner instead of a skeleton, errors show raw "Internal error" text, offline shows a generic error instead of cached data, and Applied flashes blank on tab switch. The note says what to build instead.
- **state: implement per States section (1):** behaviour is right; match the States table in the doc.

## Animations

The motion strips show the real timing as built. Each manifest entry under `motion` has an `implementation` line with the exact Reanimated calls, curves and durations. The rules behind them (frequency gate, tokens, haptics, reduced motion) are in the doc's Motion system section. When building a new animation, match the closest strip and the token table.

| Strip | What it shows |
| --- | --- |
| 01 tab indicator | Jade pill slides 250ms; screens switch with no slide |
| 02 Today first load | Sections enter, counters count, week bars grow |
| 03 Discover swipe commit | Card follows the finger, rotates, flies out on commit |
| 04 Discover undo | The passed card flies back from the side it left |
| 05 Save expanding button | Save square widens to "Saved", icon fills |
| 06 Paywall plan switch | Card colours spring, detail expands, price counts |
| 07 Segmented control | Indicator slides 250ms |
| 08 Saved remove + undo | Row leaves, gap closes, Undo toast enters |
| 09 Button press | Scale 0.97 in 120ms on press-in |

## Limits of these pictures

- Captured from the web build with test data, at 390x844. On iPhone and Android, fonts, shadows and the status bar differ slightly; spacing and layout are the same.
- Two screens embed a web page (assisted apply, resume preview) that a browser preview can't show; on a phone they render.
- Recruiter screens (R1-R5 in the doc) are not in the app yet, so there are no pictures of them. Build those from the doc's written prompts.
