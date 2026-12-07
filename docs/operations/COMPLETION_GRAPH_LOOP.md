# HireAsian completion — graph loop prompt (with SQA layer)

**Started:** 2026-12-08 · **Status:** STOPPED — every code node is DONE; only human-owned nodes remain.

## Loop prompt

```
Each tick:
1. Pick the first node below whose status is OPEN and whose depends_on are all DONE.
2. Owner "code": implement the smallest change that closes it (ponytail rules).
   Owner "human": skip; it stays OPEN in FINAL_BLOCKER_REGISTER.md.
3. SQA gate: run `scripts/sqa.sh`. The node is DONE only when every gate is PASS.
4. Log the tick below. Stop when no code node is OPEN.
```

## SQA layer — `scripts/sqa.sh`

Mirrors `.github/workflows/ci.yml` locally; any red gate fails the run.

| Gate | Command |
| --- | --- |
| API tests | `services/api: uv run pytest` |
| Migrations resolve | `alembic heads` |
| Ingestion tests | `services/ingestion: uv run pytest` |
| Production config lint | `scripts/config_lint.py` |
| Design tokens | `packages/tokens: vitest` |
| Mobile | `tsc --noEmit` + `vitest` |
| Web | `tsc --noEmit` (+ `next build` checked manually this loop) |
| Dependencies | `scripts/dependency_audit.sh` (pip-audit + `pnpm audit --audit-level=high`) |

## Task graph

| Node | Depends on | Owner | Gate | Status |
| --- | --- | --- | --- | --- |
| N1 Job collector: 15-min tiers, Workday/Personio, registry | — | code | api+ingestion | DONE (`7bd5f7c`) |
| N2 Phase 1 apply backend: Redis limits, SKIP LOCKED queue, S3 résumés, Workable, hand-off, throttles, auto-submit (flagged), Qwen | N1 | code | api+ingestion | DONE |
| N3 Mobile leftover screens from Mobbin | — | code | mobile | DONE (`5ecab5b`) |
| N4 SQA script mirroring CI | — | code | all | DONE |
| N5 Dependency audit actually runs pip-audit (bad `-q` flag) | N4 | code | audit | DONE |
| N6 Patch high-severity `postcss` under Next (pnpm override ≥ 8.5.18) | N4 | code | audit + `next build` | DONE |
| N7 Git hygiene: ignore Maestro artifacts, commit tree, push `main` | N1–N6 | code | all | DONE |
| N8 Native iOS build + simulator smoke | Xcode.app | human | — | OPEN (BLK-01) |
| N9 Android emulator + Maestro flows | free disk | human | — | OPEN (BLK-02, BLK-11) |
| N10 Docker stack up (Postgres/Redis/Typesense/collector) | Docker running | human | — | OPEN (BLK-03) |
| N11 Store billing, push, OAuth, EAS project id | store / provider accounts | human | — | OPEN (BLK-04–07) |
| N12 Live auto-submit pilot (`AUTO_SUBMIT_LIVE=1`), Qwen key, S3 bucket | N10, credentials | human | — | OPEN |

## Tick log

| Tick | Node | Outcome |
| --- | --- | --- |
| 1 | audit | All code gates PASS; dependency gate FAIL (postcss high ×2; pip-audit never ran) |
| 2 | N5 | pip-audit flags fixed → API and ingestion clean |
| 3 | N6 | postcss 8.5.34 via override; `next build` OK; 2 moderate left (Expo dev-only `minimatch`) |
| 4 | N7 | `.gitignore` Maestro runs; full `sqa.sh` PASS; committed and pushed to `main` |
