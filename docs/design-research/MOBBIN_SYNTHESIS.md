# Mobbin synthesis — HireAsian ultimate design pass

**Date:** 2026-03-12  
**Phase:** 0 (Hard Gate)  
**Mobbin MCP status:** **CONNECTED** (`plugin-mobbin-mobbin` → `namespaceStatus: ready`)  
**Live verification:** Linear iOS onboarding + Revolut welcome returned real screens with `mobbin_url` + preview images.

**task_intent (all calls):** HireAsian world-class screen-by-screen design transformation using Mobbin references  
**output_destination:** `doc`

---

## Gate log

| Check | Result |
|-------|--------|
| List Mobbin tools | Pass — `search_screens`, `search_flows`, `search_sections`, collections, save, comment |
| Live query Linear onboarding (iOS) | Pass — 5 screens |
| Live query Revolut welcome (iOS) | Pass — 5 screens |
| Fabricated references | **None** — all links below are MCP returns |

---

## Cross-cutting craft insights (from inspected screens)

1. **One decision per beat** — Duolingo / Hinge / Revolut onboarding: single question, huge chips, progress at top, thumb-zone continue.
2. **Layered neutrals > decoration** — Linear welcome uses paper + subtle dot grid + one accent CTA; Revolut dark uses stepped slate cards on black.
3. **Signal before action** — Glassdoor/Handshake job detail: salary, location, work auth, match prompt *above* Apply.
4. **Split-pane intelligence** — Grammarly: live document + score + filter chips + suggestion cards aligned to flagged text.
5. **Pipeline = Kanban + List toggle** — incident.io / Plane / folk: Display menu Board↔List; cards carry severity/priority pills; right drawer for detail without losing scroll.
6. **Paywall honesty** — Duolingo Super: clear trial, reminder-before-charge, NO THANKS escape; plan identity loud, dark patterns off.
7. **HireAsian constraints** — Mobile Expo = **candidates only**; Emp* / employer Kanban ship on **web**. Global cities/currencies in all marketing copy.

---

## Section 4 — Screen-by-screen references

### 1. Welcome / Splash (Web hero + Expo welcome)

**Queries:** Revolut welcome/splash; Linear welcome; Headspace welcome; Linear web hero-adjacent.

| App | Platform | Link |
|-----|----------|------|
| Revolut — dual CTA Create / Log in + card stack depth | iOS | [screen](https://mobbin.com/screens/f1849dd9-ff56-4a81-af5a-5e670526fa67) |
| Revolut — feature intro Get started | iOS | [screen](https://mobbin.com/screens/ecb68f1d-8d70-4b09-9279-99b5caff9507) |
| Linear Mobile — Welcome to Linear + Get started | iOS | [screen](https://mobbin.com/screens/75a9af2c-bb3a-4cbb-a49b-bc1121723a5e) |
| Linear Mobile — welcome + body + Get started | iOS | [screen](https://mobbin.com/screens/4e8425a9-7cfb-4fa7-889e-984db0aa0374) |
| Headspace — Welcome + dual entry (account / work plan) | iOS | [screen](https://mobbin.com/screens/ff050862-a7b9-49c4-8dda-298003d3d232) |

**Insights for HireAsian**
- Thumb-zone stacked CTAs (primary + secondary) — Revolut.
- Spatial depth via stacked product cards — Revolut; HireAsian = floating global match cards + 94% Match badge (not logo carousel).
- Brand-first quiet hero — Linear: mark + one sentence + one CTA.
- Dual mode entry without clutter — Headspace “or” split; HireAsian: Candidate continue vs Employer → web gate.

**Animations (spec lock):** Expo gyro parallax 3 planes + haptic CTA; web cursor tilt ±6° + word-mask reveal 40ms/line.

---

### 2. Onboarding (3–4 steps)

**Queries:** Duolingo onboarding; Headspace onboarding; Linear workspace setup; Revolut goal chips.

| App | Platform | Link |
|-----|----------|------|
| Duolingo — proficiency chips + green CONTINUE + progress | iOS | [screen](https://mobbin.com/screens/ed5fd27f-19fb-48a9-ae0f-4481e5b7671a) |
| Duolingo — narrated feature step + numbered progress | iOS | [screen](https://mobbin.com/screens/f14eec44-1e4b-4916-a22a-e030689a827a) |
| Headspace — appointment setup checklist (time estimates) | iOS | [screen](https://mobbin.com/screens/faac6177-0fb2-432c-8154-f48c7b642a79) |
| Revolut — portfolio goal single-select cards | iOS | [screen](https://mobbin.com/screens/faf766cd-8881-4282-b6ee-969fded1a8aa) |
| Linear web — invite step + pagination dots | web | [screen](https://mobbin.com/screens/ea105d60-40f2-4cfc-9854-c051dca7875b) |

**Insights**
- One focused choice + instant selected chip state (Duolingo blue border fill).
- Segmented top progress (Duolingo green bar / numbered glow).
- Activation checklist with minutes (Headspace) → map to HireAsian Live Activation Reveal (RI score + top 3 matches).
- Role choice step: Candidate vs Employer — Employer immediately routes to web (mobile isolation).

**Animations:** spring progress; top-down cascade y:-16→0; narrated parse loader with perimeter trace.

---

### 3. Authentication

**Queries:** Stripe login; Airbnb mobile auth/account; Linear check-email.

| App | Platform | Link |
|-----|----------|------|
| Stripe — Sign in card + error state | web | [screen](https://mobbin.com/screens/d36ef36b-d2e9-46ff-bac5-f1d715f30ec0) |
| Stripe — OAuth/passkey/SSO row | web | [screen](https://mobbin.com/screens/2e64feb0-9ba1-41bc-9dbc-7b8a05c174c3) |
| Airbnb — create account sheet + native pickers | iOS | [screen](https://mobbin.com/screens/f070057a-bb3f-44f4-a224-ca83e4c25685) |
| Linear — Check your email code | web | [screen](https://mobbin.com/screens/fa5eecc4-532f-4cc2-a6e8-56814eefbf89) |

**Insights**
- Elevated card on ambient mesh (Stripe) — web proof panel can sit beside auth, not fake testimonials.
- Clear incorrect-password alert (Stripe) → shake micro-animation.
- Mobile bottom sheet / native pickers (Airbnb).
- Employer credentials on Expo → `/employer-web` (already gated).

---

### 4. Candidate dashboard (“Career Command Center”)

**Queries:** WHOOP readiness; Glassdoor home (job match feed); Linear Ask/home.

| App | Platform | Link |
|-----|----------|------|
| WHOOP — readiness / metric rings home | iOS | [screen](https://mobbin.com/screens/f5784d3a-d546-44c7-b0c6-5b7c34667a60) (+ siblings in same search) |
| Glassdoor — Good morning + Top jobs for you | iOS | [flow Glassdoor job detail → home](https://mobbin.com/flows/20cbc1b9-84bf-46c2-a969-9a9cdf530a59) |
| Linear — Ask Linear workspace home | web | [screen](https://mobbin.com/screens/e8fe60b4-6db4-4485-99b8-3395d69ea7db) |

**Insights**
- Ring/score as hero metric (WHOOP) → Resume Score Ring + tabular-nums.
- Personalized greeting + ranked job cards with salary (Glassdoor).
- Calm command surface, not widget soup (Linear).
- Four modules only: Score · Top matches · Apps/interviews · Next-best-action.

---

### 5. Job discovery / search

**Queries:** Airbnb filter sheets; Glassdoor/LinkedIn/Handshake job surfaces.

| App | Platform | Link |
|-----|----------|------|
| Airbnb — Where/When/Who filter cards + Search | iOS | [screen](https://mobbin.com/screens/ead18293-e327-4fbd-b5ca-d87de116d6f2) |
| Glassdoor — job cards salary + bookmark | iOS | [flow](https://mobbin.com/flows/20cbc1b9-84bf-46c2-a969-9a9cdf530a59) |
| LinkedIn — job detail Remote/Contract pills | iOS | [flow Applying for a job](https://mobbin.com/flows/e0fc1122-ed3b-4ef9-b3f2-7ff89b8abbbc) |

**Note:** Named “Wellfound” screen search returned non-Wellfound apps; substituted **LinkedIn / Handshake / Glassdoor** job flows (documented honestly).

**Insights**
- Sticky multi-facet filter UX (Airbnb accordion cards).
- Every card: company, title, salary, location, rating/bookmark.
- HireAsian adds: Match Score Pill + 2–3 skill pills + 1 AI rationale line (must be real match-1.0, never invented).

---

### 6. Smart triage swipe deck

**Queries:** Hinge card stack / likes.

| App | Platform | Link |
|-----|----------|------|
| Hinge — card with why-liked bubble + stack peek | iOS | [screen](https://mobbin.com/screens/fc42007e-a780-4d5e-99ce-3462fb8f3afb) |
| Hinge — prompt cards + skip FAB | iOS | [screen](https://mobbin.com/screens/fbcdd966-6613-4e8e-89e0-d0947fbc4760) |
| Hinge — single-select list (gesture-adjacent craft) | iOS | [screen](https://mobbin.com/screens/ff4b7b5e-aadd-490d-b2a5-a4675e737abf) |

**Insights**
- Evidence *on* the card before commit (Hinge “Liked your photo”).
- HireAsian: salary, remote, match-1.0, 3 skills, 1 gap *before* swipe.
- Serious stamps SAVE/PASS — not playful dating chrome; keep jade/ink stamps.
- Physics: ±12° rotate, underlay scale 0.94→1, velocity commit, Undo toast + haptics.

---

### 7. Job details & match-1.0

**Queries:** Handshake job detail; Glassdoor match insights; LinkedIn Easy Apply.

| App | Platform | Link |
|-----|----------|------|
| Handshake — At a glance salary/location/auth + Apply/Save | iOS | [flow](https://mobbin.com/flows/66fa8042-d234-47a0-bfa3-5c18209d1347) |
| Glassdoor — “Is your resume a good match?” Get Insights | iOS | [flow](https://mobbin.com/flows/20cbc1b9-84bf-46c2-a969-9a9cdf530a59) |
| LinkedIn — Easy Apply progress + submit | iOS | [flow](https://mobbin.com/flows/e0fc1122-ed3b-4ef9-b3f2-7ff89b8abbbc) |

**Insights**
- Sticky Apply/Save bar (Handshake/Glassdoor).
- Explicit match CTA (Glassdoor Get Insights) → HireAsian Transparent match-1.0 breakdown + Tailor Resume.
- Consent-controlled autonomous apply toggle only when backend eligibility is true (honest UI).

---

### 8. Resume Intelligence V2 (beat Rezi)

**Queries:** Grammarly score + suggestions.

| App | Platform | Link |
|-----|----------|------|
| Grammarly — Writing quality 91 + Proofread cards | web | [screen](https://mobbin.com/screens/ab2250b7-10eb-4254-9f88-01d34329e762) |
| Grammarly — AI Grader / Ask AI | web | [screen](https://mobbin.com/screens/d1ce3447-6574-4785-a8d8-4d9f75cf64d0) |
| Grammarly — inline underlines + filter chips | web | [screen](https://mobbin.com/screens/98e1c946-2168-42ba-bef2-e9ceaa8bb293) |

**Insights**
- Split pane: canvas left, diagnostics right.
- Category filter chips All / Grammar / Clarity.
- Accept/dismiss near flagged text; score header always visible → HireAsian Mute Rule + word-level diffs + metric prompts.
- Autosave indicator; job-tailor mode as versioned branch (existing RI APIs — document gaps in BACKEND_DEPENDENCIES).

---

### 9. Embedded AI career / interview copilot

**Queries:** Linear Ask; Grammarly Ask AI; Glassdoor “Ask about jobs”.

| App | Platform | Link |
|-----|----------|------|
| Linear — Ask Linear centered composer | web | [screen](https://mobbin.com/screens/e8fe60b4-6db4-4485-99b8-3395d69ea7db) |
| Grammarly — Ask AI on floating toolbar | web | [screen](https://mobbin.com/screens/d1ce3447-6574-4785-a8d8-4d9f75cf64d0) |
| Glassdoor — Ask about jobs sparkle search | iOS | [flow](https://mobbin.com/flows/20cbc1b9-84bf-46c2-a969-9a9cdf530a59) |

**Insights**
- Contextual, not floating generic chatbot.
- Cite resume section / job requirement; 1-click Insert / Practice / Add skill.
- Streaming + 1px shimmer border during inference; reduced-motion = static.

---

### 10. Applications, tracking & autonomous consent

**Queries:** LinkedIn application status; Handshake apply confirmation.

| App | Platform | Link |
|-----|----------|------|
| LinkedIn — Application submitted timeline | iOS | [flow](https://mobbin.com/flows/e0fc1122-ed3b-4ef9-b3f2-7ff89b8abbbc) |
| Handshake — Did you apply? Yes/No honesty | iOS | [flow](https://mobbin.com/flows/66fa8042-d234-47a0-bfa3-5c18209d1347) |

**Insights**
- Chronological status + View resume.
- Honest external-apply confirmation (Handshake) aligns with HireAsian assisted-apply consent.
- Autonomous: audit badge + pause/revoke drawer — only real eligibility from API.

---

### 11. Paywall ($30Q / $99A)

**Queries:** Duolingo Super paywall / subscription.

| App | Platform | Link |
|-----|----------|------|
| Duolingo — Super free trial + TRY FOR $0 / NO THANKS | iOS | [screen](https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd) |
| Duolingo — Subscription management Max Family | iOS | [screen](https://mobbin.com/screens/fd3e8e2e-0b82-4e2f-8223-b410a3e325f9) |

**Insights**
- Reminder before trial ends; escape hatch.
- Loud plan identity; list **only implemented** HireAsian entitlements.
- Quarterly/Annual toggle with Best Value; Restore Purchases on Expo.
- No fake “unlimited AI” claims.

---

### 12. Employer dashboard / pipeline (WEB ONLY)

**Queries:** Ashby-like Kanban (closest live: folk, incident.io, Plane, Productboard drawer).

| App | Platform | Link |
|-----|----------|------|
| folk — Leads Kanban + source/salary pills | web | [screen](https://mobbin.com/screens/1d904856-2c5f-4ff6-9a5f-4e3b309099ba) |
| incident.io — Board + Display List/Board toggle | web | [screen](https://mobbin.com/screens/be22fc87-f147-4aa1-81f6-5f213d007715) |
| Plane — Work items board + view switcher | web | [screen](https://mobbin.com/screens/712ff578-6576-4714-aa2f-4dd6aeaead12) |
| Productboard — right detail drawer | web | [screen](https://mobbin.com/screens/65cb56c7-29eb-4628-b52b-b96a7ebf3ed8) |

**Note:** Direct “Ashby” query soft-matched adjacent SaaS boards; using folk/incident.io/Plane as verified references (no invented Ashby URLs).

**Insights**
- match-1.0 + top 3 competencies on every candidate card.
- CandidateReviewDrawer RTL slide-over; preserve pipeline scroll.
- Expo must **not** implement Emp* — web `/employer/*` only.

---

### 13. Notifications, settings, empty / loading / error / offline

**Queries:** Headspace empty/setup; Linear settings menus; Stripe error on login.

| App | Platform | Link |
|-----|----------|------|
| Headspace — calm empty/setup illustration + steps | iOS | [screen](https://mobbin.com/screens/faac6177-0fb2-432c-8154-f48c7b642a79) |
| Headspace — permission/nudge Save / Maybe later | iOS | [screen](https://mobbin.com/screens/f4d4386a-2307-47d1-8fb7-a0999c8d7a9b) |
| Linear — Settings / switch workspace menu | web | [screen](https://mobbin.com/screens/e8fe60b4-6db4-4485-99b8-3395d69ea7db) |
| Stripe — Incorrect email or password | web | [screen](https://mobbin.com/screens/d36ef36b-d2e9-46ff-bac5-f1d715f30ec0) |

**Insights**
- Empty = illustration + one sentence + one CTA.
- Loading = exact-geometry skeletons or narrated AI stages.
- Error = Retry; offline banner collapsible; Expo permission primers.

---

## Phase 0 follow-ups (completed this tick)

### Wellfound
- Retried `search_screens` (“Wellfound AngelList job feed”) and `search_flows` (“Wellfound job search apply”).
- **No Wellfound/AngelList app screens returned** in Mobbin MCP results (soft-matched DICE/Muse/Slack/Airbnb; flows → LinkedIn/Handshake/Glassdoor).
- **Substitution (documented, not invented):** keep LinkedIn Easy Apply + Handshake At-a-glance + Glassdoor match insights as the job discovery/detail references.

### Perplexity (web) — real hits
| Screen | Link |
|--------|------|
| Home search + sign-in modal | [screen](https://mobbin.com/screens/fa617be8-24d4-49d5-88e0-94b67f876530) |
| Structured Answer + follow-up | [screen](https://mobbin.com/screens/f9eeae1b-ff3f-43a2-a145-7f3fda3a2117) |
| Parallel research / Sources chips | [screen](https://mobbin.com/screens/f8838e0b-1127-444d-80a1-e76f309c4030) |
| Scheduled Search modal | [screen](https://mobbin.com/screens/f578bb67-84e9-41e8-9de8-abc7f09b119d) |

**Insight:** cite sources inline; stream status (“Running tasks in parallel”); follow-up composer; never invent citations for HireAsian RI/copilot.

### Notion (web) — real hits
| Screen | Link |
|--------|------|
| Customize profile onboarding | [screen](https://mobbin.com/screens/cfff79d6-aa89-4c6e-83c4-af61c5a8856c) |
| Log in — Your AI workspace | [screen](https://mobbin.com/screens/c10168a0-730b-4a72-933c-22614ff4c648) |
| Business checkout | [screen](https://mobbin.com/screens/ca310dc7-f4ec-4838-9e38-e618a0445aad) |
| Notion AI chat / Ask | [screen](https://mobbin.com/screens/fbc30f35-7e02-43fb-875d-f1a4b8eba372) |
| AI summary presets (incl. Candidate Interview) | [screen](https://mobbin.com/screens/fa0f3ae6-c4cc-432f-87ba-77e66f63146e) |

**Insight:** OAuth-primary auth; one-field onboarding; contextual AI presets for interview/copilot.

### Linear Inbox (iOS) — real hits
| Screen | Link |
|--------|------|
| Inbox + floating nav | [screen](https://mobbin.com/screens/f97b18e7-5e86-42f2-85df-9e7a000fae0e) |
| Inbox list (light) | [screen](https://mobbin.com/screens/0248e978-f201-4ecc-b2aa-19ff8c38e2e5) |
| Inbox unread blue dots | [screen](https://mobbin.com/screens/58a6ef8a-408a-4ce7-90d5-08033f7c5a47) |
| Inbox dark | [screen](https://mobbin.com/screens/22608a29-8c0c-4417-8eb6-d40ab684a3d3) |

**Insight:** avatar + action badge + title + snippet + relative time; unread density without clutter.

### Still optional later
- [ ] Arc browser welcome (if catalogued)
- [ ] Save strongest screens into Mobbin collection `HireAsian Ultimate Design`

---



---

## Match / RI / Tailoring upgrade refresh (2026-12-03)

**task_intent:** HireAsian match RI tailor upgrade beat Rezi with Mobbin patterns  
**output_destination:** `doc`  
**Mobbin MCP:** connected (`plugin-mobbin-mobbin` ready)

### Catalog notes (honest)

| Requested app | Result |
| --- | --- |
| Whoop | Name filter did not return WHOOP screens; used **Oura** + **Tempo** + **Fitbit** readiness score flows as factor-breakdown substitutes |
| Grammarly | Name filter returned sports apps; used **Craft** block/drawer editing + **Dropbox/Nextdoor** action sheets as suggestion-card / edit-sheet substitutes |
| Perplexity | Name filter missed; used **Target Q&A “Brand expert”** badge + Oura contributor rows as cited-evidence / verified-label patterns |
| Notion | Name filter missed; used **Craft** mobile block selection + formatting drawer |
| Linear | **Hit** — Linear Mobile dark issue detail |
| Revolut | Prior synthesis already has Revolut; this pass used additional dark action sheets (Letterboxd / Character AI / Unfold) |

No fabricated Mobbin URLs — links below are MCP returns.

### A — Match & score breakdown

| Source | Link | Craft takeaway for HireAsian |
| --- | --- | --- |
| Oura — Readiness flow | [flow](https://mobbin.com/flows/cd0b2e3e-e462-4d9d-ba87-f0c214fe47ca) | Large score + qualitative label (OPTIMAL/FAIR) + **contributor rows** with progress bars + chevron drill-down |
| Oura — contributor screen | [screen](https://mobbin.com/screens/121db3f0-43f9-4642-830e-d82d26190ba9) | Factor list is the product; each factor tappable |
| Tempo — Readiness 100 | [flow](https://mobbin.com/flows/a9efa80d-2426-4edb-adf2-68f9b5e01500) | Hero ring/circle score + short narrative + evidence card below |
| Fitbit — Daily readiness empty | [flow](https://mobbin.com/flows/2878d7b3-a811-4d1b-89c8-c8f121241ad9) | Calm empty: “No score” + how to unlock + About section (maps to match retry / honesty caption) |

**HireAsian lock:** ScoreRing + caption *“Role alignment score — not a hiring guarantee”*; 3-pillar cards (matched / missing / alignment); missing skills tappable → JSRI.

### B — Inline editing & diffs

| Source | Link | Craft takeaway |
| --- | --- | --- |
| Craft — block format drawer | [screen](https://mobbin.com/screens/249eac50-7565-4c6a-81d8-4c9cabf20e68) | Select block → bottom drawer for actions; never overwrite without selection |
| Dropbox — comment action sheet | [screen](https://mobbin.com/screens/6e634f22-a53f-4071-ae37-b7f5fcc00487) | Edit / Copy / Delete hierarchy; Cancel separate |
| Nextdoor — Edit sheet with subcopy | [screen](https://mobbin.com/screens/4c338342-1ca9-4357-8a4a-290fa1b8e1ce) | Primary label + grey sub-caption per action (Accept / Mute Rule / Edit) |
| Bumble — prompt picker | [screen](https://mobbin.com/screens/5d8fb2ee-78ca-4be4-9274-a8910a8b2feb) | Grounded metric chips as selectable cards before rewrite |

**HireAsian lock:** Diff cards (strikethrough delete + emerald insert); Accept / Edit / Mute with 44pt targets; metric prompt chip before fabricating impact.

### C — Dark-mode detail sheets

| Source | Link | Craft takeaway |
| --- | --- | --- |
| Linear Mobile — issue detail dark | [screen](https://mobbin.com/screens/b64a923b-dad7-457f-aaa6-0fb31dc826c9) | Near-black paper; grey comment cards; pill metadata; sticky comment bar |
| Jira Cloud — issue sheet dark | [screen](https://mobbin.com/screens/daaeadf5-1df8-4724-a96f-1a10d374600a) | Nested Details card; muted empty values; sticky comment field |
| Letterboxd — dark action sheet | [screen](https://mobbin.com/screens/37087a18-579f-4cd2-a59d-ba047d1bcc81) | Grouped actions + separate Done |
| Character AI — dark message sheet | [screen](https://mobbin.com/screens/89a11d18-6026-4f4c-bc77-f307e530b6b4) | Grabber + icon rows + Close |

**HireAsian lock:** All upgraded routes use `useThemeColors()`; sheets/surfaces use `theme.surface` / `theme.paper`, never hard-coded `#fff`.

### Evidence citation pattern (Perplexity substitute)

| Source | Link | Takeaway |
| --- | --- | --- |
| Target Q&A Brand expert | [screen](https://mobbin.com/screens/ab9ac914-bc7d-4f5d-8a03-1164fb04b624) | Verified badge on authoritative answers — map to “Verified resume fact” vs amber “Unverified / missing” |

---

## Phase progression

| Phase | Status |
|-------|--------|
| 0 Mobbin connect + Section 4 research log | **Complete** (Wellfound absent in Mobbin — substitutions logged) |
| 1 Repo audit → `REPO_DESIGN_AUDIT.md` + `BACKEND_DEPENDENCIES.md` | **Complete** |
| 2 Unified design system (tokens/dark/motion/primitives) | **Mostly complete** — theme + primitives + motion |
| 3 Welcome + public site + 3–4 step onboarding | **Complete** — welcome/hero + 4-step momentum onboarding |
| 4 Dashboard / discover / swipe / job / RI | **Complete** |
| 5 Copilot / applications / paywall | **Complete** |
| 6 Employer web + Expo polish | **Complete** (web pipeline drawer/Kanban) |
| 7 Completeness report | **Complete** — `docs/PRODUCT_DESIGN_COMPLETENESS_REPORT.md`; loop stopped |
| 4–7 Candidate surfaces → employer web → visual QA | Queued |

---

## Honesty notes

- Some named-app queries returned adjacent apps; this doc **labels substitutions** instead of inventing Wellfound/Ashby URLs.
- No codebase implementation started until this Mobbin gate passed (per prompt).
- Employer Mobbin patterns apply to **web employer** only for Expo scope.

---

## Addendum — Dark mode / motion / edge UX (2026-12-03)

**task_intent:** HireAsian candidate dark mode motion edge UX completion with Mobbin patterns  
**output_destination:** `code`  
**Mobbin MCP:** connected

### A — Notification inbox density & preferences

| Source | Link | Craft takeaway |
| --- | --- | --- |
| Linear Mobile — inbox / settings cluster | [screen](https://mobbin.com/screens/0248e978-f201-4ecc-b2aa-19ff8c38e2e5) | Dense list rows; unread affordance without clutter; calm empty |
| Slack — Updating notifications setting | [flow](https://mobbin.com/flows/a2cfe663-2e1d-471d-93f5-5ae5487f33a4) | Toggle rows + caption that in-app alerts work while OS push is separate |
| Slack — Notifications prefs | [flow](https://mobbin.com/flows/0374b54d-c76e-498e-840b-39d18ed770e0) | Grouped toggles; “Show in-app notifications” + footer honesty |

**HireAsian lock:** Themed inbox + `DataState` empty/error; prefs screen honest that remote push may still be rolling out; no fake OS permission if `expo-notifications` absent.

### B — Paywall plan toggle, restore & payment-failed recovery

| Source | Link | Craft takeaway |
| --- | --- | --- |
| Duolingo — Super / plan screens | [screen](https://mobbin.com/screens/39723f6b-997d-43c4-a0af-55fa1fddd6b6) | Plan cards with clear selected state; monthly/annual toggle |
| Revolut — blocked / failed subscription | [screen](https://mobbin.com/screens/198e044e-1ad1-4675-9f6e-178ca87fc7ea) | Calm failure copy + primary retry + secondary cancel/exit |
| Stripe Dashboard — payment link / plan review | [screen](https://mobbin.com/screens/ff2cd176-01dc-4ab7-8852-5972293d3d04) | Clear review card + sticky CTA; toggles with honest subcopy |
| Revolut — inactive + Get help | [screen](https://mobbin.com/screens/e16d5ce6-e005-45e0-8a89-64339fe2f1e3) | Status card + support link; never invent store success |

**HireAsian lock:** `payment-failed` route with Retry → paywall + Continue free → tabs; Restore/Cancel/Expire copy gated by `storeBillingEnabled()`; purchased uses animated check + capability summary.

### C — Saved lists & application pipeline trackers

| Source | Link | Craft takeaway |
| --- | --- | --- |
| Airbnb — Wishlists / saved | [screen](https://mobbin.com/screens/f9336244-41b4-46c3-80bc-a3749c31aa4f) | Empty CTA to explore; filter chips; remove with undo affordance |
| Linear — Issues pipeline / view options | [screen](https://mobbin.com/screens/fea8a7b6-2b61-4b0b-a13d-2d2b7a610d63) | Segmented Overview/Updates/Issues + status columns; sliding indicator |
| Linear — status pills on issue | [screen](https://mobbin.com/screens/ed788cb0-3715-4383-9cbd-783d2a55bdf8) | Timeline pills + activity empty without inventing events |

**HireAsian lock:** Applications List↔Pipeline segmented switcher (`SPRING_SNAP`); Saved Interested/Priority filters + Undo toast; application detail interview empty + status pills + haptic on confirm.


---

## Addendum — Leftover screens (2026-12-07)

**task_intent:** redesign the candidate screens that had no Mobbin reference yet
**Source:** Mobbin web search (signed in), iOS screens. Links are real search hits.

| HireAsian screen | Mobbin references | Pattern applied |
| --- | --- | --- |
| `job/closed`, `apply/ai-failed`, `+not-found` | [Noom](https://mobbin.com/screens/46a84752-17ac-441b-b955-02f3a9ac5f34), [Oura](https://mobbin.com/screens/9dbf6e35-9643-449f-9d0f-c89cc6248a49), [Lloyds](https://mobbin.com/screens/be0058dd-381a-4dbd-a5d6-a4adfd9a7657) | Shared `DataState fill`: tinted glyph badge, centered message, primary CTA pinned to thumb zone, secondary as text link |
| `forgot-password`, `reset-password` | [Rover](https://mobbin.com/screens/ef8a3523-c46d-48f3-a68c-e346fee2e11f), [Wealthfront](https://mobbin.com/screens/ccc57d9c-d73f-4c19-8f1f-ad7b348ac0f8), [Lightyear](https://mobbin.com/screens/4835ecb7-bd54-49dc-9677-5cdb9089f685) | Form → "Check your email" / "Password updated" success state instead of alerts |
| `job/report` | [LinkedIn](https://mobbin.com/screens/5c5e4de9-0bde-46b0-9a9c-49ebeb7ce74a), [Lloyds](https://mobbin.com/screens/c16d8bac-23bf-494f-9d2f-3d22feaa0a9e) | In-place "Thanks for reporting" confirmation |
| `resume/templates` | [stoic.](https://mobbin.com/screens/0b2c1ea1-0241-4e2f-817e-0045b0990347) | 2-column grid with a page sketch per template |
| `career-potential/index`, `pathway/[id]` | [Brilliant](https://mobbin.com/screens/fd4efbd9-32d7-4abb-b129-dd5d335245ad), [Discord](https://mobbin.com/screens/e281d437-4786-4462-b86d-77cc3e38884b), [Lightyear](https://mobbin.com/screens/e5f270fc-0ae7-4752-839b-798f40108b7d) | Skill evidence as tinted chips; development ideas as numbered path with rail |
| `career-potential/plan/[id]` | [Wealthfront automated plan](https://mobbin.com/screens/b637a09c-20e3-4fb7-b9c7-eea5951e487f) | Progress summary + checklist stepper |
| `career-potential/history` | [Oura reports](https://mobbin.com/screens/c77903fc-5d5e-4ad8-acf0-98991710f382) | Date-led rows instead of engine version |
| `autonomous-apply/campaigns` | [Neo Financial automations](https://mobbin.com/screens/5820623f-d315-416d-842c-336adf23fd91) | One row per campaign with live run/pause switch (adds resume call) |
| `notifications-permission` | [Fabric](https://mobbin.com/screens/fcccbd90-a124-4654-abef-cad9547adab2), [N26](https://mobbin.com/screens/2f25fdd4-ba14-42ae-9845-9cc3a2dbb1ce) | Already matched (toggle rows + honest notice) — unchanged |
| `career/mock-interview` | [Imprint](https://mobbin.com/screens/7ccfb1ff-2d36-44f5-bb5a-5132de925072), [Muse](https://mobbin.com/screens/deb721b1-e366-46b5-bb29-b4b4d7eb999e) | Already matched (progress bar + one question per beat) — unchanged |
| `session-expired` | [Hinge](https://mobbin.com/screens/2b5225dc-1e9d-4806-aea1-a1b5e07f3ff6) | Already a focused sign-in form — unchanged |

Not changed this pass (already close to references, or no strong Mobbin match): `resume/builder`, `resume/preview`, `apply/preview/[id]`.
