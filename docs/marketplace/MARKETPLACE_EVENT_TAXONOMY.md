# Marketplace event taxonomy (`marketplace-1.0`)

Date: 2026-12-02  
Source of truth (code): `services/api/app/modules/marketplace/taxonomy.py`, `services/api/app/modules/marketplace/events.py`  
Public catalog: `GET /api/v1/marketplace/taxonomy` (no auth)

## Purpose

Phase 10 introduces a **single vocabulary** for two-sided marketplace analytics. Events are durable in Postgres, idempotent, privacy-filtered, and mirrored to the transactional outbox as `marketplace.{event_name}`.

**Honesty:** Compose baseline had **no historical backfill** into `marketplace_events` for Phase 1–9 actions. Funnel counts reflect events emitted **after** migration `20261202_0014` is applied and traffic uses updated API paths. See `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`.

## Version

- `event_version`: **`marketplace-1.0`** (`EVENT_VERSION` in taxonomy module)

## Candidate events (`CANDIDATE_EVENTS`)

| Event | Typical trigger |
| --- | --- |
| `candidate_registered` | `POST /api/v1/auth/register` |
| `onboarding_completed` | Activation thresholds met; also emitted from `GET /api/v1/marketplace/me/activation` |
| `resume_uploaded` | Resume ingest / upload completion |
| `profile_completed` | Resume ready + skills + preferences; activation endpoint |
| `discoverability_enabled` | Candidate opts in via privacy endpoint |
| `job_viewed` | Authenticated `GET /api/v1/jobs/{id}` detail (one per candidate×job via idempotency key) |
| `job_saved` | Save job action |
| `job_swiped` | Swipe gesture / equivalent button |
| `application_started` | Application draft created |
| `application_submitted` | Application confirmed submitted (employer apply path included) |
| `application_withdrawn` | Withdrawal |

## Employer events (`EMPLOYER_EVENTS`)

| Event | Typical trigger |
| --- | --- |
| `employer_registered` | `POST /api/v1/employer/auth/register` |
| `organization_created` | Org created on register / org create |
| `organization_verified` | Ops `POST /api/v1/ops/organizations/{id}/verify?status_value=verified` only |
| `job_created` | Employer job draft created |
| `job_published` | Verified org publish succeeds (Typesense upsert) |
| `applicant_received` | ATS row created from apply |
| `applicant_reviewed` | ATS stage → `under_review` |
| `candidate_shortlisted` | ATS stage → `shortlisted` |
| `interview_scheduled` | ATS stage → `interview` |
| `offer_created` | ATS stage → `offer` |
| `candidate_hired` | ATS stage → `hired` |

ATS mapping: `ATS_STAGE_EVENTS` in taxonomy — events fire only on **explicit human stage advances**, not on listing views or drafts.

## Semantic rules (non-negotiable)

| Rule | Rationale |
| --- | --- |
| **`job_viewed` ≠ application** | Views measure interest; applications require start + submit events |
| **Shortlist ≠ interview** | `candidate_shortlisted` and `interview_scheduled` are distinct events |
| **Offer ≠ hire** | `offer_created` must not be counted as `candidate_hired` |
| **No PII in `properties`** | See privacy below |
| **Domain match ≠ verification** | Never emit `organization_verified` from employer self-service |

## Idempotency

Table: **`marketplace_events`**

- Column: `idempotency_key` (unique constraint `uq_marketplace_events_idempotency`)
- On duplicate key: `emit_marketplace_event` returns the existing row — **no double count** in funnel queries
- Default key: SHA-256 (truncated) of `(event_name, actor_id, organization_id, job_id, candidate_id, selected property fields)` — see `_default_idempotency` in `events.py`
- Callers may pass explicit keys for lifecycle boundaries (e.g. `onboarding_completed:{candidate_id}`, `job_viewed:{candidate_id}:{job_id}`)

## Privacy

Blocked property keys (`BLOCKED_PROPERTY_KEYS` in taxonomy): email, name, first/last, phone, resume/resume_text, password, token, work authorization fields, salary/amount.

`emit_marketplace_event` → `_safe_props()` strips blocked keys and coerces values to safe JSON scalars (shallow dict cleaning).

**Never** store email or resume text in `properties` or outbox payload for marketplace events.

Allowed examples: `source`, `ownership`, `stage`, `reviewer`, `application_id`, `ats_id`, `swipe_id`, `decision`.

## Persistence and outbox

**Table `marketplace_events`** (migration `20261202_0014`):

| Column | Role |
| --- | --- |
| `id` | UUID PK |
| `event_name` | Taxonomy name |
| `event_version` | `marketplace-1.0` |
| `occurred_at` | UTC timestamp |
| `actor_type` | `candidate` \| `employer` \| `system` \| `ops` |
| `actor_id` | String actor reference |
| `organization_id`, `job_id`, `candidate_id` | Optional FK context |
| `source` | Default `api` |
| `properties` | JSON (filtered) |
| `idempotency_key` | Deduplication |

When `enqueue=True`, each insert also calls `enqueue_outbox` with:

- `event_type`: **`marketplace.{event_name}`** (e.g. `marketplace.job_viewed`)
- `aggregate_type`: `marketplace_event`
- `aggregate_id`: marketplace event row id
- `payload`: names, version, actor, org/job/candidate ids, safe properties

Downstream consumers (PostHog, warehouse) should subscribe to outbox / replicate from `marketplace_events`. `capture()` still logs stub analytics — not authoritative for funnel ops queries.

## Implementation reference

| File | Responsibility |
| --- | --- |
| `services/api/app/modules/marketplace/taxonomy.py` | Event sets, version, blocked keys, ATS map |
| `services/api/app/modules/marketplace/events.py` | `emit_marketplace_event`, privacy, idempotency, outbox |
| `services/api/app/models/marketplace.py` | SQLAlchemy models |
| `services/api/alembic/versions/20261202_0014_marketplace_events.py` | Schema |

Emit sites include: `auth.py`, `jobs.py`, `swipes.py`, `applications.py`, `resumes.py`, `employer.py`, `admin_ops.py`, `marketplace.py` (activation).