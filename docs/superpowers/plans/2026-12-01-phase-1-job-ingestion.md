# HireAsian Phase 1 Job Ingestion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist normalized jobs from a Greenhouse public board connector into Postgres and expose `GET /api/v1/jobs` for the mobile feed seed.

**Architecture:** SQLAlchemy models + Alembic in `services/api`; ingestion package under `services/ingestion` with a Greenhouse fetcher and upsert into the API DB. No LinkedIn/Indeed. Temporal deferred — sync CLI for Phase 1.

**Tech Stack:** FastAPI, SQLAlchemy 2, Alembic, httpx, Postgres, pytest, uv

**Spec:** `docs/superpowers/specs/2026-12-01-hireasian-mvp-design.md`  
**Audit:** `docs/architecture/oss-job-ingestion-audit.md`

## Global Constraints

- Only public ATS board APIs / employer seed data in Phase 1.
- Never hard-code brand hex in UI (N/A here); jobs must carry `source` + `external_id`.
- Dedup key: `(source, external_id)`.
- Independent Python lockfile via uv.

## Review Focus

- Upsert is idempotent on re-ingest of the same Greenhouse payload — Task 3.
- Malformed Greenhouse JSON does not crash the batch (skip + count errors) — Task 2.
- Jobs list never returns stack traces; empty list is `[]` — Task 4.
- Closed/expired jobs excluded from default list filter — Task 4.
- Fixture-based tests pass offline (no live network in CI) — Tasks 2–3.

## File map

| Path | Responsibility |
| --- | --- |
| `services/api/app/db.py` | Engine + session |
| `services/api/app/models/job.py` | Company, JobSource, Job |
| `services/api/alembic/` | Migrations |
| `services/api/app/api/v1/jobs.py` | List jobs |
| `services/ingestion/hireasian_ingestion/` | Greenhouse fetch + normalize + upsert |
| `services/ingestion/tests/fixtures/greenhouse_board.json` | Offline fixture |

---

### Task 1: Job models + Alembic

**Files:**
- Create: `services/api/app/db.py`, `services/api/app/models/__init__.py`, `services/api/app/models/job.py`, `services/api/alembic.ini`, `services/api/alembic/env.py`, first revision
- Test: `services/api/tests/test_models_job.py`

**Interfaces:**
- Produces: `Job(id: UUID, source: str, external_id: str, title: str, company_name: str, location: str | None, apply_url: str, description_text: str | None, is_active: bool, content_hash: str, raw: dict, fetched_at: datetime)` with UniqueConstraint `(source, external_id)`

- [ ] **Step 1: Write failing test** that creates a Job and asserts unique constraint on `(source, external_id)` using SQLite in-memory or Postgres if available.
- [ ] **Step 2: Implement models + `get_session`; add SQLAlchemy/Alembic deps.**
- [ ] **Step 3: Generate migration; run tests green; commit** `feat(api): add job models and migration`

---

### Task 2: Greenhouse normalize (fixture)

**Files:**
- Create: `services/ingestion/pyproject.toml`, `hireasian_ingestion/greenhouse.py`, `hireasian_ingestion/normalize.py`, `tests/test_greenhouse_normalize.py`, `tests/fixtures/greenhouse_board.json`

**Interfaces:**
- Produces: `normalize_greenhouse_job(raw: dict, board_token: str) -> NormalizedJob` with fields matching upsert input; `parse_greenhouse_board(payload: dict, board_token: str) -> list[NormalizedJob]`

- [ ] **Step 1: Write failing tests** for one happy job + one missing-id skip.
- [ ] **Step 2: Implement normalize using Greenhouse board API shape (`id`, `title`, `absolute_url`, `location.name`, `content`).**
- [ ] **Step 3: Green + commit** `feat(ingestion): normalize Greenhouse board jobs`

---

### Task 3: Upsert jobs

**Files:**
- Create: `hireasian_ingestion/upsert.py`, `tests/test_upsert.py`

**Interfaces:**
- Produces: `upsert_jobs(session, jobs: list[NormalizedJob]) -> UpsertResult(inserted: int, updated: int, skipped: int)`

- [ ] **Step 1: Failing test** — insert then re-upsert same external_id → `inserted=1, updated=1` (or updated≥1), row count 1.
- [ ] **Step 2: Implement upsert with PostgreSQL `ON CONFLICT` or merge.**
- [ ] **Step 3: Green + commit** `feat(ingestion): idempotent job upsert`

---

### Task 4: `GET /api/v1/jobs` + seed CLI

**Files:**
- Create: `services/api/app/api/v1/jobs.py`, `services/ingestion/hireasian_ingestion/cli.py`
- Modify: `services/api/app/main.py`
- Test: `services/api/tests/test_jobs_list.py`

**Interfaces:**
- Produces: `GET /api/v1/jobs` → `{ "data": [ { "id", "title", "company_name", "location", "apply_url", "source", "fit_score": null } ], "meta": { "count": N } }` active only
- CLI: `uv run python -m hireasian_ingestion.cli seed-fixture` loads fixture into DB

- [ ] **Step 1: Failing API test** with DB fixture.
- [ ] **Step 2: Implement route + seed CLI.**
- [ ] **Step 3: Green + commit** `feat(api): list jobs and seed from Greenhouse fixture`

---

### Task 5: Docs

- [ ] Update root README with ingestion commands; commit audit already in `docs/architecture/`.
- [ ] Commit `docs: Phase 1 ingestion runbook`

## Self-review

- Audit decisions covered: owned Greenhouse connector, no JobSpy LinkedIn.
- Types: `NormalizedJob` shared conceptually with API Job columns.
- Review Focus pinned to Tasks 2–4.
