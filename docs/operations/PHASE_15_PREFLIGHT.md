# Phase 15 — Preflight report

**Date:** 2026-12-02  
**AI:** Groq/Qwen **DEFERRED BY FOUNDER** — no key requests, no provider calls.

## Service health

| Service | Status |
| --- | --- |
| `postgres` (`hireasian-postgres-1`) | Up, healthy, `:5432` |
| `api` (`hireasian-api-1`) | Up, healthy, `:8000` |
| `redis` | Up, healthy |
| `typesense` | Up |
| `worker` | Up |
| Web `:3000` / Expo `:8081` | HTTP 200 (preserved) |

## Disk

| Mount | Avail | Note |
| --- | --- | --- |
| Data volume | ~16 GiB free (~92% used) | Sufficient for a compressed `pg_dump`; monitor closely |

## Alembic

| Location | Revision |
| --- | --- |
| Host files | Through `20261202_0016` |
| Live Postgres `alembic_version` | **`20261202_0014`** |
| Gap | Must apply **0015** then **0016** |

## Migration 0016 review

| Check | Result |
| --- | --- |
| Depends on | `20261202_0015` |
| Upgrade | Additive: nullable `candidates.email_verified_at`; create `auth_tokens` + indexes/FK |
| Downgrade | Drops `auth_tokens` and column only (not used for routine recovery) |
| Destructive user-data overwrite | **None** identified |
| `auth_tokens` in DB today | **Absent** |

## Migration 0015 review (also pending)

| Check | Result |
| --- | --- |
| Upgrade | Additive: create `ai_usage_events` + indexes |
| Destructive | **None** |

## Host vs container

| Check | Host | Running API image |
| --- | --- | --- |
| Image id | — | `sha256:0c7d8b48…` (created ~03:42Z) |
| `career.py` lines | 603 | 280 |
| `auth_token.py` | Present | **Missing** |
| Alembic 0016 in image | Present on host | **Missing** (image tops at ~0014 era) |
| password-reset routes | Present on host | **Absent** in container |

**Conclusion:** Reported Phase 14/non-AI auth work is **IMPLEMENTED on host, NOT DEPLOYED** to Compose API/DB. Proceed with backup → `alembic upgrade head` (0015+0016) via host against published Postgres → rebuild **api only**.
