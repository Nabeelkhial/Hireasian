# Autonomous Apply — Existing System Audit (Phase 0)

**Date:** 2026-12-02  
**Phase:** 21 / Phase 0  
**AI policy:** No Groq/Qwen provider calls unless separately authorized. Tailor may stay offline/deterministic.  
**Constraint:** No code changes in this phase — audit only.

## Verdict

HireAsian today is a mature **assisted** apply stack:

> prepare package → candidate approve → open employer `apply_url` in WebView → human submit → confirm Applied

There is **no autonomous submission path**, no apply-consent model, no ATS partner credential vault, no apply execution queue, and no first-party Playwright apply worker. Ingested Greenhouse / Lever / Ashby / SmartRecruiters boards are **discovery-only**.

Phase 21 must **extend** existing seams without breaking assisted mode, quotas, honesty rules, or ingestion.

---

## 1. What already exists (reuse)

| Area | Location | Status |
| --- | --- | --- |
| Swipes | `services/api/app/api/v1/swipes.py`, `models/swipe.py` | Interest only: `pass` \| `interested` \| `priority` |
| Saved | `api/v1/saved.py` | Derived from interested/priority swipes |
| Applications CRUD | `api/v1/applications.py`, `models/application.py` | Create, list, get, patch, interview-status |
| Status helpers | `modules/applications/status.py` | Applied requires `confirmed=True` |
| Tailor workflow | `workflows/tailor_application.py` | Confirmed-facts only; optional AI gateway |
| Resume (single master) | `api/v1/resumes.py`, `models/candidate.py` | Ready gate before prepare |
| Quota / plan | `auth.py` consume/refund + `modules/billing/plans.py` | Daily caps; AI failure refunds |
| Assisted WebView | `apps/mobile/app/apply/assisted/[id].tsx` | Human submit; no CAPTCHA bots |
| Tracker UI | `apps/mobile/app/(tabs)/applications.tsx`, `lib/applications/tracker.ts` | Groups by status |
| Email confirm webhook | `api/v1/webhooks.py` | Stub; secret header; sets Applied |
| Outbox | `platform/outbox.py` + worker flush | Enqueues `application.*`; **no apply executor** |
| Temporal bridge | `platform/temporal_*.py` | Optional; only `application.tailor` registered |
| Board identity | `models/company_board.py`, `jobs.source` / `external_id` / `apply_url` | Enough for adapter routing |
| Ingestion adapters | `services/ingestion/.../adapters/{greenhouse,lever,ashby,smartrecruiters}.py` | Public list/fetch only |
| Employer ATS | `POST /employer/apply/{job_id}` → `AtsApplication` | Separate from candidate `Application` |
| Career assistant | `modules/assistant/career.py` | Explicitly refuses auto-apply claims |
| Redis | Compose + ingestion board locks | **Not** an apply job queue |
| Latest migration | `20261202_0021_phase16_ops_interview_fields.py` | Next additive migration starts at `0022` |

---

## 2. Swipe system

**Endpoints**

- `POST /api/v1/swipes` — `{ job_id, decision }`
- `DELETE /api/v1/swipes/{job_id}` — undo (hard delete)

**Ownership:** `device_id` from headers (`owner_key_from_headers`), not candidate JWT.

**Invariant:** Swipe never creates an application and never marks Applied.

**Phase 21 impact**

- Autonomous mode must **not** redefine swipe meanings without a backward-compatible preference (`application_mode`) and tests.
- Identity bridge required: swipe `device_id` ↔ candidate `auth_sub` when enqueueing apply from swipe interest.
- A swipe alone must **not** authorize submission; explicit consent required.

---

## 3. Application create + tailor

**`POST /api/v1/applications`** gates (order):

1. `mode ∈ {quick, full}`
2. Job active + fetched within 48h
3. Idempotent unique `(device_id=auth_sub, job_id)`
4. Ready resume
5. Active plan (402) → consume daily quota (429)
6. Tailor workflow; failure → refund + 503 `ai_failed`
7. Status `awaiting_approval`, `submission_channel=assisted`
8. Outbox `application.prepared`

**Channels reserved but unused:** `partner_api`, `email` (`DEFAULT_CHANNEL = assisted`).

**Invariants to preserve**

- No invented facts in tailor
- AI failure does not burn quota
- Create never lands in `applied`
- Right-to-work only from explicit answers

---

## 4. Status model (current)

```
preparing | ready | awaiting_approval | approved |
submitted_unconfirmed | applied | not_applied | withdrawn | expired
```

**Transition rules today are weak:** `apply_status_transition` enforces Applied↔confirmed but allows free assignment for most other statuses. Phase 21 must introduce an explicit FSM for autonomous statuses without breaking assisted PATCH clients.

**Design honesty (handoff / workspace rules)**

- Applied only with user confirmation or confirmation email — never on a timer
- No CAPTCHA solving
- No right-to-work inference

---

## 5. Resume + profile

- One master resume per candidate (`resume_status=ready` required)
- No multi-resume library; no per-application resume FK
- Package JSON on application is the closest snapshot; detail still returns live master `resume_text`
- Profile prefs live in `Candidate.profile` JSON (roles, locations, salaryBand, workModes, …)
- Onboarding Terms/Privacy consent is **client-only** — not auditable server-side
- Settings “Let AI tailor” is local UI state only

**Gaps for Phase 21:** consent table, immutable package/resume snapshot, structured autonomous preferences, answer provenance store.

---

## 6. Quota / billing

| Plan class | Daily prepare cap (code) |
| --- | --- |
| quarterly / yearly | 10/day |
| diamond | 50/day |

Note: marketing/paywall copy historically mentioned monthly free-4; **implementation is daily**. Autonomous submit should reuse the same prepare quota unless product later splits quotas — do not invent a second silent pool.

RevenueCat / Stripe are **not** wired (QA plan endpoint only).

---

## 7. Confirmation webhook

`POST /api/v1/webhooks/email/application-confirmed`

- Auth: `X-Webhook-Secret`
- Match: `application_id` or UUID in subject
- Effect: Applied + `confirmed=True` + outbox + analytics `proof=email`

**Gaps:** no ESP inbound parse; secret can confirm any id; weak idempotency. Keep as proof seam; harden before production ESP.

---

## 8. Tracker / mobile UX

Assisted funnel:

`apply/[id]` → `apply/preview/[id]` → `apply/assisted/[id]` → tracker confirm

Copy already states HireAsian does not solve CAPTCHAs or auto-fill without the user. Autonomous UX must clearly separate **Prepared / Submitting / Submitted / Confirmed Applied / Needs action** and never promise universal auto-submit.

---

## 9. ATS providers — ingest vs submit

### What HireAsian stores today

| Field | Use |
| --- | --- |
| `company_boards.provider` + `board_identifier` | Board slug / token / company id |
| `jobs.external_id` | Source job id |
| `jobs.apply_url` | Assisted WebView target |
| `jobs.raw` / job_sources | Observation metadata |

### Official submission contracts (research — not implemented)

| Provider | Discovery (HireAsian today) | Official submit path | Auth required | Phase 21 stance |
| --- | --- | --- | --- | --- |
| **Greenhouse** | Public Job Board API list/jobs | `POST .../boards/{token}/jobs/{id}` | **Per-board Job Board API key** (Basic Auth; key as username) | Adapter **skeleton + fixtures**; live submit **EXTERNALLY BLOCKED** without employer-issued key |
| **Lever** | Public `v0/postings/{site}` | Postings apply (`v0` key query **or** `v1` API key) + questions endpoint | **Per-account API key** from Lever Super Admin | Same — no universal HireAsian key |
| **Ashby** | Public job board GraphQL / posting API | `applicationForm.submit` (+ file upload handles) | Org API credentials | Research-supported; not activated |
| **SmartRecruiters** | Public company postings | `POST /postings/{uuid}/candidates` | `X-SmartToken` / OAuth scope | Research-supported; not activated |
| **HireAsian employer jobs** | Native | `POST /employer/apply/{job_id}` | Candidate JWT | First **controlled** end-to-end adapter candidate (in-platform) |

**Critical:** Greenhouse docs state submission requires a Job Board API key created in that employer’s Greenhouse account. HireAsian **cannot** submit to arbitrary Greenhouse boards with one shared credential.

**Lever** Postings apply is rate-limited (429); retries must be classified; ambiguous timeouts must check for duplicate acceptance before retry.

---

## 10. Worker / queue / Playwright

| Component | Reality |
| --- | --- |
| Worker loop | Flush outbox → optional ingestion tick |
| Redis | Ingestion locks only |
| Apply queue | **Missing** |
| Playwright in HireAsian | **Missing** as first-party; optional transitive via `ats-scrapers` |
| Browser apply today | Client `react-native-webview` only |

Phase 21 browser automation (if added) must be a **new isolated worker path**, CAPTCHA-stop, no session reuse across candidates, and never claimed as universal.

---

## 11. Employer ATS vs candidate Application

Two decoupled paths:

1. **Sourced / marketplace jobs** → candidate `Application` (assisted) — no `AtsApplication`
2. **Employer-owned jobs** → `AtsApplication` via `/employer/apply/{job_id}` — does not create candidate `Application` (optional FK unused)

Autonomous external ATS submit should hang off candidate `Application` + `submission_channel` (`partner_api` or new `autonomous_*`). In-platform HireAsian jobs can use a first-party adapter that creates ATS rows with explicit consent.

---

## 12. Consent / authorization (current)

| Kind | Persisted server-side? |
| --- | --- |
| Onboarding Terms/Privacy | No (client store) |
| Share resume / discoverable | Yes |
| Autonomous apply grant | **No** |
| Answer-generation / browser automation auth | **No** |
| Revocation audit | **No** |

This is the largest product/legal gap for Phase 21.

---

## 13. Phase 19 / 20 context (preserve)

- Phase 19: session verification (web/sessionStorage paths)
- Phase 20: refresh concurrency (`FOR UPDATE` + reuse grace) deployed and DB-verified
- Do not regress auth/refresh while adding apply workers
- AI remains deferred unless founder re-authorizes keys

---

## 14. Gap map for Phase 21

| Capability | Status | Action |
| --- | --- | --- |
| Assisted prepare + human submit | Implemented | Preserve as default `application_mode=assisted` |
| Explicit autonomous consent | Missing | New model + API + UI |
| Single-swipe → enqueue | Missing | Preference-gated; explain ineligibility |
| Immutable package/resume snapshot | Partial | Freeze on prepare/submit |
| Answer prep with provenance | Partial (3 fields) | Extend; no fabrication |
| Policy engine (freshness, prefs, quota, support) | Missing | New |
| ATS adapter registry | Missing | Interface + capability matrix |
| Greenhouse/Lever/Ashby/SR live submit | Externally blocked | Fixtures + mock E2E; activate only with per-employer credentials |
| HireAsian in-platform adapter | Feasible | Best controlled E2E proof |
| Browser worker | Missing | Optional; stop on CAPTCHA/auth walls |
| Apply queue + concurrency limits | Missing | Redis/worker or Temporal |
| Honest verification statuses | Partial | Extend FSM; evidence required for Applied |
| Batch campaigns | Missing | After single-swipe path |
| Mass real-employer submit tests | Forbidden | Mocks + controlled sandbox only |

---

## 15. Non-negotiable invariants (carry into design)

1. Never mark `applied` without evidence (`confirmed` / provider reference / trusted webhook).
2. Never invent employment, degrees, skills, salary history, or work authorization.
3. Never solve or bypass CAPTCHA / bot walls / employer auth.
4. Never submit via ATS APIs without the required per-employer authorization.
5. Never duplicate applications for the same owner+job.
6. Never treat a swipe alone as consent.
7. Preserve assisted path and existing application migration history.
8. Preserve quota consume/refund semantics.
9. Preserve canonical jobs + ingestion architecture.
10. Do not claim universal auto-apply if only selected adapters work.

---

## 16. Recommended build order (post-audit)

1. **Design docs** (Phase 1) — orchestrator contracts, security, product spec, ATS contract.
2. **Consent + mode preference** (Phase 2–3) — server-auditable; swipe gating.
3. **Preparation pipeline + snapshots** (Phase 4) — offline-safe without live LLM.
4. **Adapter framework + HireAsian in-platform + mock Greenhouse/Lever fixtures** (Phase 5).
5. **Queue / verifier / statuses** (Phase 7–8).
6. **Browser adapter stub with CAPTCHA-stop** (Phase 6) — capability `not_universally_supported`.
7. **Candidate UX + campaigns** (Phase 9–10).
8. **Tests + reports** (Phase 11–12).

**Acceptance target for “feature complete” (not production):**  
Candidate with explicit consent swipes an eligible **controlled test job**; application is prepared and submitted through a **verified authorized adapter** (HireAsian in-platform and/or mocked partner); tracker shows an honest result.

---

## 17. Classification snapshot (pre-implementation)

| Item | Classification |
| --- | --- |
| Assisted apply | **IMPLEMENTED AND TESTED** |
| Autonomous apply | **NOT IMPLEMENTED** |
| ATS ingest | **IMPLEMENTED** |
| ATS outbound submit | **NOT IMPLEMENTED** / **EXTERNALLY BLOCKED** (credentials) |
| Apply consent | **NOT IMPLEMENTED** |
| Apply execution queue | **NOT IMPLEMENTED** |
| Playwright apply worker | **NOT IMPLEMENTED** |
| Live Groq answer gen | **DEFERRED BY FOUNDER** |
| Production readiness claim | **OUT OF SCOPE** for Phase 21 |
