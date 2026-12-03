# Phase 22 — Test report

**Date:** 2026-12-02  
**Environment:** Local host (uv/pytest + pnpm/vitest). Compose API rebuilt for corridor endpoint verification.  
**Constraints observed:** No paid AI, no live external applications, no real transactional email sends in tests.

## Commands and results

### API — Phase 21 + 22 + matching

```bash
cd services/api
uv run pytest tests/test_phase21_autonomous_apply.py \
  tests/test_phase22_autonomous_apply.py \
  tests/test_matching_engine.py -q --tb=line
```

**Result:** 35 passed, 0 failed

### API — full suite

```bash
cd services/api
TYPESENSE_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 uv run pytest -q --tb=line
```

**Result:** 179 passed, 6 skipped, 0 failed (54.85s)

Skips: live Groq / optional external markers only (no production credentials required).

### Alembic

```bash
cd services/api && uv run alembic -c alembic.ini heads
```

**Result:** `20261202_0022 (head)` — no Phase 22 migration added (status strings / JSON execution only).

### Mobile

```bash
cd apps/mobile && pnpm test && pnpm typecheck
```

**Result:**
- Vitest: 5 files, **23 passed** (includes new `tracker.test.ts`)
- `tsc --noEmit`: **pass** (after parseInt token fixes on autonomous-apply screens)

### Web

```bash
cd apps/web && pnpm exec tsc --noEmit
```

**Result:** pass (exit 0)

### CI workflow

- File: `.github/workflows/ci.yml`
- Syntax: present; jobs for api / mobile / web
- **Remote GitHub Actions run:** NOT executed in this session — do not claim CI is green on the remote until a push/PR run succeeds

### Compose live check

```bash
curl -H "X-Ops-Token: …" http://127.0.0.1:8000/api/v1/ops/marketplace/corridor-inventory
```

**Result:** 200 after `docker compose up -d --build api worker`  
Inventory: 1619 active / 1 employer-owned / PK=3 AE=6 SA=0 QA=0 (see `PHASE_22_CORRIDOR_INVENTORY.md`)

## Phase 22 scenario coverage (automated)

| # | Scenario | Covered by |
| --- | --- | --- |
| 1 | Assisted default | `test_assisted_default_for_new_candidate` |
| 2 | No autonomous without consent | `test_autonomous_requires_explicit_consent` |
| 3 | Consent version + timestamp | `test_consent_version_and_timestamp_recorded` |
| 4–6 | Revoke / keep submitted | `test_revoke_prevents_new_queue_and_keeps_submitted` (+ Phase 21) |
| 7–9 | Duplicate protection | Phase 21 + `test_duplicate_queue_messages_idempotent` + `test_double_process_does_not_create_duplicate_ats` |
| 10–11 | Cancel rules | `test_cancel_before_submit_ok_after_submit_blocked` |
| 12–15 | Closed / provider / salary floor | `test_closed_job_not_submitted`, `test_ineligible_provider_blocked`, `test_missing_salary_does_not_satisfy_floor` (+ Phase 21 stale) |
| 16–19 | Profile / mode | `test_switch_to_assisted_blocks_process` (+ stale resume path in orchestrator; resume-hash covered in code path) |
| 20–24 | Failure / uncertain | `test_ambiguous_timeout_becomes_submission_unknown_no_blind_retry` |
| 25–30 | Security | IDOR + auth + capabilities secret checks |
| 31–36 | Mobile UX | Screens wired to live APIs; tracker unit labels; **no native device E2E this session** |
| 37–39 | CI | Workflow added; local commands verified |

## Not tested

- Native iOS/Android device UI automation
- Browser Playwright walkthrough of consent screens
- Live Greenhouse/Lever submission (intentionally blocked)
- Real email delivery
- Remote GitHub Actions run
- Production deploy / monitoring / backups
- Multi-worker Postgres race under load (unique constraints + IntegrityError path unit-covered; not load-tested)

## Matching evaluation note

Additional synthetic eval cases (`pk_to_uae`, `pk_to_remote`, `unknown_work_auth`, etc.) are labeled **synthetic**. Offline P@10 remains synthetic-only — **no production candidate outcome dataset**.
