# HireAsian: Engineering Handoff (Candidate MVP + Employer)

Nov 30, 2026 · Nabeel Khayal · Live copy: https://claude.ai/artifact/Fkqw18SJ3QmATb8CwhnMtZ

## Overview

Build the candidate **Expo mobile** app first (MVP). Employer Emp* screens are designed as 390×844 phone frames but ship on the **web recruiter portal** (`/employer/*`) — not inside Expo. Every screen, state and flow below is in `screens/` (source), `screenshots/` (images) and `preview/` (open in a browser). The live design canvas is https://claude.ai/artifact/QeBxSPkQUSyBEKKBWTVENx.

| Area | Folder | Release | Screens |
| --- | --- | --- | --- |
| Candidate app | 1-candidate | MVP | 18 + tab bar + brand board |
| Edge cases and states | 2-edge-cases | MVP | 18 |
| Public site | 3-public-site | MVP | 7 |
| Employer (web portal; Emp* frames are phone mockups, not Expo routes) | 4-employer | MVP should-have | 13 |
| Admin | 5-admin | MVP (internal) | 10 |
| AI agent marketplace | 6-agent-marketplace-later | Later (2027) | 10 |

Sample names, companies and numbers on screens are placeholder data. Employer prices still show [PRICE] and are not decided.

## Screen inventory

"Live" means the prototype has working state (inputs, toggles, animation); the rest are linked static screens.

### Candidate app

| Screen | File | Purpose | Prototype |
| --- | --- | --- | --- |
| Welcome + onboarding | Onboarding | Sign-in, 12-step questionnaire, resume parse, review, summary | Live |
| Discover | Discover | Swipe deck: pass, interested, priority; undo; empty state | Live |
| Job details | Job | Fit score breakdown, skills, role, CTA to apply | Live |
| Prepare application | Apply | Mode switch, AI resume changes, required employer questions | Live |
| Application preview | CAppPreview | Everything the employer will see, AI parts marked | Static |
| Submission status | CSubmitStatus | "Did you finish submitting?" proof step | Static |
| Applications tracker | Tracker | List and pipeline views | Live |
| Application detail | CAppDetail | Timeline, documents, recruiter, notes | Static |
| Saved jobs | CSaved | Priority and saved lists | Static |
| AI Career | Copilot | Weekly summary, chat, prompt chips | Live |
| Mock interview | CMock | Question, record, feedback | Static |
| Profile | Profile | Facts with source labels, visibility switch | Live |
| Resume manager | CResumes | Original + tailored versions | Static |
| Notifications | CNotifications | Grouped by today / this week | Static |
| Settings | CSettings | Account, privacy, data export and delete | Static |
| Subscription | CSubscription | Free vs Plus | Static |
| Paywall | CPaywall | Plus at US$9.99/month, shown at the free limit | Static |
| Purchase success | CPurchased | Trial started confirmation | Static |

### Employer

| Screen | File | Purpose |
| --- | --- | --- |
| Overview (recruiter home) | EmpDashboard | AI-ranked candidates per job, "Why #N" explanations |
| Candidate profile | EmpCandidate | Rank breakdown, facts with source labels |
| Ranking feedback | EmpRankFeedback | "Not a fit" reasons that tune ranking for one job |
| Talent search | EmpTalent | Plain-language search, ranked results |
| Shortlist, Pipeline | EmpShortlist, EmpPipeline | Team review and stage board |
| Schedule, Messages, Team | EmpSchedule, EmpMessages, EmpTeam | Interview slots, chat, roles |
| Setup and company | EmpOnboard, EmpCompany | Verification and profile |
| Jobs | EmpJobCreate, EmpJobManage | Plain-language job creation, funnel |

### Other

- **Public site:** PubLanding, PubProduct, PubTalent, PubAgents, PubPricing, PubLogin, PubSignup.
- **Admin:** AdmDash, AdmUsers, AdmJobs, AdmEmployers, AdmAgents, AdmReports, AdmAbuse, AdmHealth, AdmAIQuality, AdmIntegrations.
- **AI agent marketplace (later):** AgDiscover, AgDetail, AgCompare, AgCapability, AgDemo, AgRequest, AgTrial, AgProcure, AgDeploy, AgPerformance.
- **Shared component:** TabBar, with candidate, employer and admin tab sets.

## Design tokens

One light theme, one accent (jade). All text pairs pass WCAG AA (4.5:1) at body size. Machine-readable copies: `tokens/tokens.json`, `tokens/tokens.css`, `tokens/tailwind.preset.js`.

### Color

| Token | Hex | Use |
| --- | --- | --- |
| ink | #14171A | Primary text, dark surfaces, primary buttons on light screens |
| paper | #F6F4EF | App background |
| surface | #FFFFFF | Cards, inputs, sheets |
| muted | #5B6168 | Secondary text, labels |
| line | #DCD7CC | Borders on inputs, outline buttons |
| divider | #EFECE5 | Row dividers inside cards |
| jade | #0F7A5C | Accent: matches, success, main CTA on most screens |
| jade-dark | #0B5C45 | Link hover, text on green tint |
| jade-bright | #3FBF93 | Accent on dark surfaces only |
| tint-green / fg | #E3F1EC / #0B5C45 | Verified, Found, Can work |
| tint-amber / fg | #FBF1DC / #7A4F00 | AI-inferred, warnings, needs sponsorship |
| tint-red / fg | #FBE7E2 / #9A3A24 | Gaps, errors, pass |
| tint-blue / fg | #E4EBFB / #1C3F9E | Info, visa, audited |
| danger | #B4432B | Destructive buttons, pass icon |

### Type

| Style | Font | Size / line height | Weight |
| --- | --- | --- | --- |
| Display | Space Grotesk | 34–44 / 1.05 | 600, tracking -0.03em |
| Title | Space Grotesk | 24–30 / 1.1 | 600–700 |
| Number | Space Grotesk | 20–40 / 1 | 700 |
| Body | Inter | 15 / 1.5 | 400–500 |
| Label | Inter | 12, uppercase, tracking 0.08em | 600 |
| Small | Inter | 12–13 / 1.45 | 400–600 |

No text below 12px. Wordmark: "HireAsian" in Space Grotesk 700, tracking -0.03em.

### Spacing, radius, elevation

- **Grid:** 8px base. Screen side margin 24px. Gap between sections 24px, inside cards 12–16px.
- **Frame:** 390 × 844 design size. Status area 44px. Header 56px. Tab bar 84px (including home indicator).
- **Touch targets:** 44px minimum. Primary buttons 56px, secondary 48–52px, chips 36–44px.
- **Radius:** cards 20px, swipe card 24px, buttons 14px, inputs 14px, chips and pills fully round.
- **Elevation:** flat by default. Swipe card shadow 0 12px 32px rgba(20,23,26,.10). Welcome cards 0 18px 36px rgba(4,40,30,.35). No glassmorphism, no gradients except the loading shimmer.

### Logo

An H built from a short stem with a jade head (the person), a tall stem (the job) and a crossbar (the match). 64-unit grid: stems 9 wide, crossbar 22 × 8, head radius 5. SVGs in `brand/`.

## Components and interactions

| Component | Variants | Notes |
| --- | --- | --- |
| Button | primary (jade or ink), secondary (outline), danger, text link | 56px primary; disabled = #DCD7CC bg, #5B6168 text, label says what is missing |
| Header | large title, back + centered title, close + action | 56px; icon buttons are 44px circles with aria-label |
| Tab bar | candidate (Expo + web), employer (web only), admin (internal) sets | 5 tabs, active = jade + aria-current=page. Never mount the employer set in Expo. |
| List row | plain, with avatar, with tag, link with chevron | min 64px, divider #EFECE5 |
| Tag | green, amber, red, blue, gray, ink | 11px, 600, pill |
| Chip | single, multi (+ / ✓ icon), removable | aria-pressed; country picker is a chip grid with search |
| Radio list | with optional sub-line | role=radiogroup; dot scales in |
| Switch | on, off, locked | role=switch, aria-checked |
| Meter | jade, amber (below 60%) | fills on enter |
| Stat tile | light, dark | number + label |
| Notice | gray, green, amber, red, blue | icon + one or two sentences |
| Timeline | done, now, todo | now has an amber ring |
| State block | icon + title + text | used by every empty, error and offline screen |
| Skeleton | card, buttons | shimmer 1.4s, aria-hidden, wrapped in role=status |
| Ranked candidate card | rank, avatar, fit, tags, expandable "Why #N", 3 actions | native details/summary |

Layout rule: children of a scrolling column must not shrink (`flex-shrink: 0`), or cards that clip their overflow get squashed.

### Swipe deck (Discover)

1. Drag follows the pointer; the card rotates by dx / 18 degrees.
2. A stamp fades in with distance: INTERESTED (jade) for right, PASS (red) for left; full at 100px.
3. Release thresholds: right over 110px = interested, left over 110px = pass, up over 130px = priority save. Anything less springs back.
4. On a decision the card flies off in 320ms, then the next card scales from 0.96 to 1 with a slight overshoot.
5. Every gesture has a button twin: pass, priority, interested. Undo appears in a toast for the last action.
6. When the deck is empty, show the "You're caught up" state with a reset or widen-filters action.

Swipe decisions are saved immediately and must be idempotent, since undo restores the previous card.

## Motion

Standard easing: cubic-bezier(.2,.8,.2,1). Spring: cubic-bezier(.2,.9,.3,1.3). With reduce-motion on, every animation is off.

| Moment | Duration | Easing | Detail |
| --- | --- | --- | --- |
| Screen content enter | 450ms, 70ms stagger per section | Standard | translateY 12px to 0, fade in |
| Onboarding step change | 420ms | Standard | slide 28px from the right going forward, from the left going back |
| Progress bar fill | 500ms | Standard | width change per step |
| Logo build (welcome) | 1.7s total | Standard + spring | stems grow, bar grows left to right, head drops in |
| Welcome card loop | 7.2s cycle, two cards half a cycle apart | (.4,0,.2,1) | front card stamps, flies off right (clipped), next card rises from 0.9 |
| Swipe fly-off | 320ms | (.4,0,1,1) | translate 520px, rotate 22deg |
| Next card in | 450ms | Spring (.2,.9,.3,1.25) | scale 0.96 to 1 |
| Radio dot, switch knob | 250–300ms | Spring | scale 0 to 1 / translateX 20px |
| Meter fill | 900ms, 250ms delay | Standard | width 0 to value |
| Chart bars | 800ms, 50ms stagger | Standard | scaleY from bottom |
| Typing dots (AI chat) | 1.1s loop | ease | 3 dots, 150ms offset |
| Skeleton shimmer | 1.4s loop | linear | gradient sweep |
| Button press | 150ms | ease | scale 0.97 |

## Onboarding questionnaire

12 steps in 5 sections (Account, Resume, Goals, Preferences, Privacy) on a 5-segment progress bar. "No resume" skips steps 3 and 4. Continue stays disabled until required answers are in, and its label names what is missing.

| Step | Section | Fields | Required | Rules |
| --- | --- | --- | --- | --- |
| 0 Welcome | — | Language, Continue with email / Google / Apple | — | 12 UI languages; strings must be translatable |
| 1 Basics | Account | First and last name, email, country, phone | Name, email, country, 2 consents | Email regex; phone optional, never shown; all countries by region, Asia first |
| 2 Method | Resume | Upload resume or answer questions | One choice | PDF or Word up to 5 MB |
| 3 Parsing | Resume | — | — | Async job; errors route to edge screens |
| 4 Review | Resume | Experience, education, skills | — | Each fact tagged From resume or AI guessed |
| 5 Career stage | Goals | Looking now (private), career stage | Both | Single choice |
| 6 Roles | Goals | Roles (max 5), what matters next, industries | Roles, goal | Roles prefilled from resume |
| 7 Work | Preferences | Job type, workplace, countries, relocate | First three | 51 Asian countries in 5 regions, popular outside Asia, all 148 others on demand, search, "Anywhere (remote)" |
| 8 Pay | Preferences | Currency, lowest amount, period, share | Amount (skippable) | Numbers over 0; 30 currencies; sharing off by default |
| 9 Availability | Preferences | Earliest start, notice period | Start | Single choice |
| 10 Right to work | Preferences | Per country: status, any-employer, valid until; who can see | Optional | One card per country. Never inferred. Never lowers match score. Visa names for 21 markets |
| 11 Languages | Preferences | Languages (29), English level | Both | Multi and single choice |
| 12 Privacy | Privacy | Visibility, AI help level, notifications | Visibility, AI help | Recommended: verified employers, draft and approve |
| 13 Summary | — | All answers | — | Each line jumps back to its step |

Right-to-work statuses: Citizen, Permanent resident, Work visa or permit, Dependant or spouse visa with work rights, Student visa, Would need sponsorship, Prefer not to say. Visa follow-ups show only for the three visa statuses. Visa names need a local legal check before launch.

## Paywall and subscription

Plus costs US$9.99 a month after a 7-day free trial, through App Store and Google Play subscriptions. Discovery, matches and the tracker stay free.

| Feature | Free | Plus |
| --- | --- | --- |
| Swiping, matches, explained scores | Unlimited | Unlimited |
| Application tracker | Yes | Yes |
| AI-tailored applications | 3 per calendar month | Unlimited |
| Mock interviews | No | Yes |
| Weekly plan from AI Career | No | Yes |
| Salary ranges by role and city | No | Yes |

The paywall shows when a user starts a 4th tailored application in a month, taps a Plus-only feature, or opens Settings › Subscription. Never before the user has seen matches. Closing it returns to the same place.

- Price, period and trial terms sit directly above the purchase button.
- Auto-renew text, Terms, Privacy and Restore purchase are on screen.
- Use the store's localized price string, not a hard-coded "US$9.99".
- Reminder 2 days before the trial converts.

| State | Screen |
| --- | --- |
| Trial started | CPurchased |
| Payment failed or billing retry | SPaymentFailed (Plus paused, data kept) |
| AI tailoring failed | SAIFailed (no free credit used) |
| Restore with no purchase found | Inline message on CPaywall |
| Cancelled | Plus until period end, then Free |

## Recruiter AI ranking

Every applicant to a job gets a 0–100 fit score from five weighted factors. The AI orders candidates; people make every decision, and nobody is rejected automatically.

fit = 100 × Σ wᵢ·sᵢ, with each sᵢ in [0, 1] and Σ wᵢ = 1.

| Factor | Weight | Measures | Card example |
| --- | --- | --- | --- |
| Must-have skills | 35% | Share of must-haves found; verified counts more than declared | 8 of 9 |
| Relevant results | 25% | Outcomes matching the job's goals (semantic match) | Cut failed payments 37% |
| Seniority fit | 15% | Years and level against the job's range | 6 yrs vs 5+ |
| Logistics | 15% | Location, start date, pay overlap, right to work vs the job's own requirement | All match |
| Nice-to-haves | 10% | Optional skills and domains | No lending |

Recruiters can adjust weights within 5–50% each. Bands: Strong 80+, Possible 60–79, Low under 60.

- **Never used as inputs:** name, photo, age or birth date, gender, ethnicity, religion, nationality, marital status, disability, or anything inferred about them.
- **Right to work** counts only against the job's stated requirement.
- **Source labels** (Verified, Declared, AI-inferred) carry through; AI-inferred facts count at reduced weight.
- **"Not a fit" feedback** tunes ranking for that job only; the candidate is not told.
- **Recompute** on new application, job change or profile change; show "updated N min ago".
- **Audit:** monthly score parity by gender, nationality and age band; log factor scores, model and prompt versions.
- **Explanations** come from stored factor scores, never a second free-text model call.

## Edge cases and states

| Trigger | Screen | Primary | Secondary |
| --- | --- | --- | --- |
| Matches loading | SDiscoverLoading | — (skeleton) | — |
| No network | SOffline | Try again | Open saved |
| Resume over 5 MB | SResumeTooBig | Choose another file | Answer questions |
| Unreadable resume | SResumeUnreadable | Choose another file | Answer questions |
| Resume partly parsed | SResumePartial | Continue | — |
| Job closed | SJobClosed | Back to Discover | Similar jobs |
| Likely scam | SScamWarning | Report this job | Leave job |
| AI tailoring error | SAIFailed | Try again | Use original |
| No submission proof after 7 days | SSubmitUnconfirmed | Yes, I applied | No, I didn't |
| Session older than 30 days | SSessionExpired | Sign in | — |
| Payment failed | SPaymentFailed | Update payment | Stay on Free |
| Nothing saved | SSavedEmpty | Go to Discover | — |
| No applications | STrackerEmpty | Find jobs | — |
| No notifications | SNotifEmpty | — | — |
| Before OS notification prompt | SNotifPermission | Allow notifications | Not now |
| Delete account | SDeleteAccount | Delete (type DELETE) | Cancel |
| Employer not verified | SEmpVerifyPending | Back to overview | — |
| Few strong matches | SEmpNoMatches | Edit requirements | See all |
| Deck finished | Discover | Start over / widen filters | — |
| Required field missing | All forms | Disabled button names the field | Inline red hint |

- Applied only with proof: user confirmation or a confirmation email. Never on a timer.
- AI failures never use a free credit and never send anything.
- Show the OS notification prompt only after SNotifPermission is accepted.
- Account deletion: soft-delete 30 days, then hard-delete.

## Analytics events

Never send names, emails, resume text, pay amounts or right-to-work answers as properties.

| Event | When | Key properties |
| --- | --- | --- |
| onboarding_step_completed | Continue on a step | step, section, skipped, duration_ms |
| resume_parse_finished | Parse job ends | result (ok, partial, too_large, unreadable), duration_ms |
| onboarding_completed | Summary reached | path (resume, manual), steps_skipped |
| job_card_viewed | Card becomes top card | job_id, fit_score, position |
| job_decision | Swipe or button | job_id, decision, input (swipe, button), fit_score |
| job_decision_undone | Undo tapped | job_id |
| application_prepared | Preview reached | job_id, mode, ai_changes_count |
| application_confirmed | Proof recorded | job_id, proof (user, email), days_to_confirm |
| paywall_viewed | Paywall opens | trigger (limit, feature, settings) |
| trial_started / subscription_renewed / subscription_failed | Store callbacks | store, country |
| ai_failure | Any AI call fails | feature, error_type |
| employer_ranking_viewed | Recruiter home loads | job_id, applicants, strong_count |
| employer_why_opened | "Why #N" expanded | job_id, rank |
| employer_candidate_action | Profile, Shortlist or Not a fit | job_id, rank, action, reason |

## Accessibility

WCAG 2.1 AA on iOS, Android and web.

- Every swipe has a button twin; screen-reader users never need gestures.
- 44px touch targets; no text under 12px; token color pairs pass 4.5:1.
- Icon-only buttons have labels.
- Radio groups, switches, chips and tabs expose role and state.
- Status changes are announced: parse progress, toasts, form errors.
- Meaning never rests on color alone.
- Reduce motion turns off every animation.
- Dynamic Type up to 200% without truncating buttons.
- Right-to-left layout for Urdu and Arabic.

## Acceptance criteria

- [ ] A new user completes all 12 onboarding steps by either path and lands on Discover.
- [ ] Resume upload parses text PDF and Word; too-large and scanned files route to their error screens.
- [ ] Discover swipes, buttons and undo save the right decision; empty deck shows its state.
- [ ] Every match score shows reasons and gaps; no score is described as a hiring chance.
- [ ] AI tailoring never adds a claim missing from the profile; removed claims are listed.
- [ ] Right-to-work employer questions are never auto-answered.
- [ ] Applied only with user confirmation or a confirmation email.
- [ ] 4th tailored application opens the paywall; purchase, restore and failed payment work in both stores.
- [ ] Recruiter ranking uses the five-factor score; "Why #N" matches stored factors; no excluded attribute reaches the ranker.
- [ ] Every data screen has loading, empty, error and retry states.
- [ ] Accessibility checks pass with VoiceOver and TalkBack.

## Open questions

- Is the 7-day free trial confirmed?
- Employer pricing is still [PRICE].
- Visa names for 21 countries need a legal check per market.
- North Korea is in the country list; keep or remove?
- Which UI languages ship at launch?
- Who reviews scam-flagged jobs, and what is the response target?
