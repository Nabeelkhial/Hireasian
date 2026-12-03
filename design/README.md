# HireAsian design handoff

Everything the frontend needs to build HireAsian exactly as designed. This folder lives at `design/`. The Cursor rule is installed at repo root `.cursor/rules/hireasian-design.mdc` so it loads on every request.

Live canvas: https://claude.ai/artifact/QeBxSPkQUSyBEKKBWTVENx · Spec doc: https://claude.ai/artifact/Fkqw18SJ3QmATb8CwhnMtZ

## What is here

| Path | What it is | Use it for |
| --- | --- | --- |
| `handoff.md` | Full spec: tokens, components, swipe rules, motion, onboarding fields, paywall, AI ranking, edge cases, analytics, accessibility, acceptance criteria | The source of truth for behaviour |
| `screenshots/<area>/*.png` | 2x image of every screen, plus every onboarding step | Visual target for each screen |
| `screens/<area>/*.dc.html` | Original design source of every screen: exact markup, inline styles, sample data, and the state logic for interactive screens | Exact spacing, colours, copy and behaviour |
| `preview/*.html` | Each screen as a clickable page (open `preview/index.html`) | Clicking through flows locally |
| `tokens/` | `tokens.json`, `tokens.css` (CSS variables), `tailwind.preset.js` | Theme setup, no hard-coded hex values |
| `brand/` | Logo mark and app icons as SVG | Favicon, app icon, header logo |
| `inventory.json` | Every screen with its area, title, frame size and whether it is interactive | Scripting, checklists |
| `.cursor/rules/hireasian-design.mdc` | Rules Cursor loads automatically | Keeps generated code on-design |

Areas: `1-candidate`, `2-edge-cases`, `3-public-site`, `4-employer`, `5-admin`, `6-agent-marketplace-later` (do not build yet).

**Surface split (binding):** Emp* frames in `4-employer` are 390×844 phone mockups of the **recruiter product**, but they ship on **web** (`/employer/*`), not in Expo. The Expo app is **candidate-only**. Do not add employer login, tabs, or Emp* routes under `apps/mobile/`.

## How to read a `.dc.html` screen

- The markup inside `<x-dc>` is the screen. Styles are inline, so every value you see is the exact design value.
- `{{name}}` is a value from `renderVals()` in the `<script type="text/x-dc">` block at the bottom.
- `<sc-if value="{{x}}">` renders its children when `x` is true. `<sc-for list="{{items}}" as="item">` repeats them.
- `onClick="{{handler}}"` and friends are event handlers defined in `renderVals()`.
- `<dc-import name="TabBar" set="candidate" active="discover">` mounts the shared tab bar component.
- `href="Job.dc.html"` is a link to another screen; see the route map below.

## Suggested route map (Next.js App Router)

| Screen file | Route |
| --- | --- |
| Onboarding (step 0) | `/welcome` |
| Onboarding (steps 1–13) | `/onboarding/[step]` |
| Discover | `/discover` |
| Job | `/jobs/[id]` |
| Apply, CAppPreview, CSubmitStatus | `/jobs/[id]/apply`, `/jobs/[id]/apply/preview`, `/jobs/[id]/apply/status` |
| Tracker, CAppDetail | `/applications`, `/applications/[id]` |
| CSaved | `/saved` |
| Copilot, CMock | `/career`, `/career/mock-interview` |
| Profile, CResumes | `/profile`, `/profile/resumes` |
| CNotifications | `/notifications` |
| CSettings, CSubscription | `/settings`, `/settings/subscription` |
| CPaywall, CPurchased | `/plus`, `/plus/success` (paywall as a full-screen sheet) |
| Pub* | `/`, `/product`, `/talent`, `/agents`, `/pricing`, `/login`, `/signup` |
| Emp* (**web only** — not Expo) | `/employer`, `/employer/login`, `/employer/register`, `/employer/onboarding`, `/employer/jobs`, `/employer/jobs/new`, `/employer/talent`, `/employer/candidates/[id]`, `/employer/shortlist`, `/employer/pipeline`, `/employer/schedule`, `/employer/messages`, `/employer/team`, `/employer/setup`, `/employer/company` |
| Adm* | `/admin/...` (internal) |
| S* (edge cases) | Not routes: states of the screens above (loading, empty, error) |

## Build order

1. Tokens and fonts (Space Grotesk, Inter), then the shared components listed in `handoff.md`.
2. Welcome and onboarding, Discover (swipe deck), Job, Apply, Tracker.
3. Profile, Saved, AI Career, Settings, paywall.
4. Edge-case states for every screen above.
5. Employer on **web** (not Expo): Overview with AI ranking, Candidate profile, Talent, Pipeline — match Emp* design frames.

## Prompt to paste into Cursor

> Read `design/README.md` and `design/handoff.md`. Build the `Discover` screen to match `design/screenshots/1-candidate/Discover.png` and `design/screens/1-candidate/Discover.dc.html` exactly, using the tokens in `design/tokens/` and the shared components. Include the swipe rules, button twins, undo toast and empty state from the spec.

## Notes

- Screenshots render headings in a stand-in font (Space Grotesk could not be downloaded when they were made). The sources and tokens use the real Space Grotesk.
- In `preview/`, buttons and forms work but drag-to-swipe does not; use the live canvas to feel the swipe.
- Names, companies and numbers are sample data. Employer prices show `[PRICE]` and are undecided.
