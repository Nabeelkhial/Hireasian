# Backend dependencies — UI must not invent APIs

**Scope:** Phase 1 companion to [REPO_DESIGN_AUDIT.md](./REPO_DESIGN_AUDIT.md)  
**Rule:** Screens may only claim capabilities that exist below. Missing rows = **UI gap** or **blocked until backend**.

---

## Auth / session

| Need | Backend | UI note |
| --- | --- | --- |
| Candidate login / me / delete / export | `auth.py` | Mobile + web candidates |
| Password reset request / confirm | `POST /auth/password-reset/*` | Mobile `forgot-password` + `reset-password`; token only in email when delivery works |
| Employer JWT | `employer.py` + JWT `typ` gate | **Web only** — Expo never stores employer JWT; `/employer-web` opens browser |
| Ops auth | `admin_ops` / ops deps | Web `/ops` |

### Transactional email (password reset & verification)

HireAsian sends security mail through **Resend** (`app.modules.email.service`). Without configuration, APIs still succeed but `email_delivery.status` is **`blocked`** — the mobile UI must not promise inbox delivery.

| Variable | Required | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes for live send | Resend API key; empty → blocked delivery |
| `RESEND_FROM` | No | From address; default `HireAsian <noreply@hireasian.app>` |

See also [EMAIL_INTEGRATION.md](./EMAIL_INTEGRATION.md). Legacy SMTP env vars are **not** used by the API; use Resend for reset and verification email.

---

## Jobs / discovery

| Need | Backend | UI note |
| --- | --- | --- |
| Job list / detail / related / report | `jobs.py` (Typesense or Postgres) | No Typesense-branded chrome required |
| Swipe left/right + undo? | `swipes.py` | Gesture **and** button parity |
| Saved jobs | `saved.py` | Empty / loading / error / retry |
| Match-1.0 score | `GET /jobs/{id}/match` | **Never** frame as hire chance |
| Recommendations | `GET /recommendations` | Ranking must exclude protected attrs |

---

## Applications / apply

| Need | Backend | UI note |
| --- | --- | --- |
| Prepare / track applications | `applications.py` | Mark Applied only after confirm or confirmation email |
| Daily caps | Entitlements `applications_daily_cap` | Gate prepare CTA on `can_prepare` |
| Autonomous apply consent | `POST /autonomous-apply/...` + `work_authorization_instructions` required | **Never** auto-answer / infer right-to-work |
| Queue / campaigns | `autonomous_apply.py` | Show policy reject reasons honestly |

---

## Resume Intelligence (RI)

| Need | Backend | UI note |
| --- | --- | --- |
| RI v1 / v2 analyze + snapshots | `intelligence.py` `/me/resume-intelligence*` | |
| Job-specific analysis + improvements | `/jobs/{id}/resume-analysis/v2*` | Improvements have `decision` endpoints |
| Resume versions / approve / preview / export | `/jobs/{id}/resume-versions*` | Job-tailor as versioned branch |
| Inline word diffs / mute-this-rule | **No dedicated diff/mute endpoints found** | **UI gap** — Grammarly-style inline diff cannot ship as “wired” until API exists; use suggestion cards + decision endpoints only |
| Quality / skills review | RI v2 quality + skills | |

---

## Career / assistant / interview

| Need | Backend | UI note |
| --- | --- | --- |
| Career potential v2 pathways/plans | `/me/career-potential/v2*` | Mobile routes exist |
| Assistant chat + history | `/assistant/chat`, conversations | Refuse hire-chance framing (server already guards) |
| Interview prep / mock | `interview_prep.py` | Entitlement: `can_mock_interview` |
| Citations / sources | Assistant responses as returned | Do **not** invent Perplexity-style citations |

---

## Billing / paywall

| Need | Backend | UI note |
| --- | --- | --- |
| Plan keys | `quarterly` · `yearly` · `diamond` | Caps 10 / 10 / 50 apps/day |
| Localized price string | `localized_price` / `plans.*.price` | Currently placeholder `"Price from App Store"` |
| QA plan activate | `POST /entitlements/plan` | Lab-only; disabled in production |
| Store IAP / RevenueCat | **Not wired** (`webhooks` stub; health: store billing off) | Paywall must say store price unavailable until connected — never hard-code US$9.99 |
| Commercial targets `$30Q` / `$99A` | Client `PLUS_COMMERCIAL_TARGETS` only | Display **only** via store-localized strings in production UI |

---

## Notifications

| Need | Backend | UI note |
| --- | --- | --- |
| Inbox list + push prefs | `notifications.py` | Linear Inbox density patterns OK |
| Push delivery | Prefs exist; delivery wiring TBD | Empty/error states required |

---

## Employer (web only)

| Need | Backend | UI note |
| --- | --- | --- |
| Full employer platform | `employer.py` | Kanban / pipeline / talent / messages / billing |
| Candidate work auth on profiles | Prefs `work_authorization` / `right_to_work` | Display only — never auto-fill for candidates |
| Fit / hire rate analytics | Employer analytics | Fit ≠ hire chance; hire_rate is pipeline metric |

---

## Motion / sensors (client)

| Need | Backend | UI note |
| --- | --- | --- |
| Reanimated / gestures | Client-only | Already in mobile |
| Gyro parallax welcome | **No `expo-sensors` usage** | **UI gap** — optional craft; not API-blocked |
| Framer Motion on web | **Not installed** | Use CSS / Reanimated rules; do not add Framer unless product asks |

---

## Honest blocked list (do not fake in UI)

1. Store-localized checkout amounts (IAP not wired).  
2. Grammarly-grade inline word-diff + mute-rule persistence (no endpoints).  
3. Wellfound-specific UX patterns (no Mobbin catalog; use LinkedIn/Handshake/Glassdoor refs).  
4. Employer product inside Expo (forbidden — gate to web).  
5. Match score as “chance of getting hired”.  
6. Auto-answered right-to-work / inferred work auth.
