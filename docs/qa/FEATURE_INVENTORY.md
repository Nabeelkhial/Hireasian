# Feature Inventory — Candidate Portal

Auth legend: **Pub** = public, **Auth** = JWT required

## Mobile routes (`apps/mobile/app`)

| Route | Purpose | Auth | Backend deps | Interactive | Test status |
| --- | --- | --- | --- | --- | --- |
| `/welcome` | Entry / sign-in CTA | Pub | — | Buttons | BLOCKED (Expo blank) |
| `/onboarding/[step]` | Multi-step onboarding (basics→privacy) | Mixed | `POST /auth/register`, `PATCH /auth/me` | Forms, country picker, switches | API partial PASS; UI NOT TESTED |
| `/resume` | Master resume hub | Auth | `/resumes/me*` | Navigate upload/template | BLOCKED UI |
| `/resume/templates` | Template picker | Auth | `/resumes/templates`, `from-template` | Select + continue | API PASS |
| `/resume/builder` | Build document | Auth | from-template | Forms | BLOCKED UI |
| `/resume/review` | Confirm parsed facts | Auth | `POST /resumes`, `PUT /resumes/facts` | Toggles confirm | API PASS (gate) |
| `/resume/preview` | Preview/download | Auth | preview/download | View PDF/MD | API PASS PDF |
| `/(tabs)` Discover | Swipe deck | Auth | `/jobs`, `/swipes` | Swipe + buttons | API PASS; UI BLOCKED |
| `/(tabs)/saved` | Saved/interested | Auth | `/saved` | Open job/apply | API PASS |
| `/(tabs)/applications` | Tracker | Auth | `/applications` | Status actions | API + persona PASS |
| `/(tabs)/profile` | Profile summary | Auth | `/auth/me` | Links settings/resume/paywall | BLOCKED UI |
| `/(tabs)/career` | AI career stub | Auth | — | Chips → “coming with Plus” | NOT IMPLEMENTED (chat) |
| `/job/[id]` | Job detail + fit | Auth | `/jobs/{id}` | Apply / report | API PASS |
| `/job/closed` | Inactive job | Auth | 410 handling | Dismiss | Code present |
| `/job/report` | Report job | Auth | `POST .../report` | Form | API PASS |
| `/apply/[id]` | Prepare application | Auth | entitlements + applications | Answers, prepare | API PASS |
| `/apply/preview/[id]` | CAppPreview package | Auth | `GET applications/{id}` | Edit/approve | Persona PASS |
| `/apply/assisted/[id]` | Assisted submit UX | Auth | package | Open employer | NOT fully verified (no real ATS) |
| `/apply/ai-failed` | Prepare failure | Auth | — | Retry | Code path |
| `/application/[id]` | Application detail | Auth | GET/PATCH | Confirm Applied | API PASS gates |
| `/paywall` | Plans | Auth | `/entitlements/plan` | Activate QA plans | API PASS; store NOT IMPLEMENTED |
| `/settings` | Account / export / delete | Auth | me/export/delete | Actions | API PASS |
| `/notifications` | Inbox sample | Auth | — | Mark UI | NOT IMPLEMENTED delivery |
| `/notifications-permission` | Permission prompt | Auth | — | Allow/deny UI | Stub |
| `/session-expired` | Auth loss | Pub | — | Re-login | Code present |

## Web routes (`apps/web`)

| Route | Purpose | Auth | Status |
| --- | --- | --- | --- |
| `/` | Marketing hero | Pub | PASS (browser) |
| `/product` | How it works | Pub | PASS |
| `/pricing` | Plan copy (no hard-coded $) | Pub | PASS |
| `/signup` | Point to Expo app | Pub | PASS |
| `/login` | Point to Expo app | Pub | PASS — candidate web login NOT IMPLEMENTED |
| `/talent` | Talent marketing | Pub | HTTP 200 |

## Backend feature modules

| Feature | Implementation | Verified |
| --- | --- | --- |
| Register / login / me | Yes | PASS |
| Email verification | No | NOT IMPLEMENTED |
| Password reset | No | NOT IMPLEMENTED |
| Soft delete 30d + purge op | Yes | PASS schedule + session block |
| Data export | Yes | PASS |
| Resume upload + size/ext validation | Yes | PASS |
| Resume fact confirm → ready | Yes | PASS |
| Template resume | Yes | PASS |
| PDF download | Yes | PASS |
| Job feed + search `q` | Yes (Typesense) | PASS |
| Rich filters | No | NOT IMPLEMENTED |
| Swipe / undo / saved | Yes | PASS |
| Fit score + factors | Yes | PASS |
| Protected attrs scrubbed | Yes (code + matching) | PASS intent |
| Prepare gated by plan∧quota∧resume_ready | Yes | PASS |
| Tailor package | Deterministic facts | PASS |
| Applied without confirm blocked | Yes | PASS |
| Email confirm webhook | Secret required | PASS auth gate |
| AI career chat | No API | NOT IMPLEMENTED |
| Push/email notifications | No | NOT IMPLEMENTED |
| RevenueCat | Deferred | NOT IMPLEMENTED |
