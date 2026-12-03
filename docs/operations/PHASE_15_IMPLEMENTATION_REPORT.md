# Phase 15 — Implementation report

**Updated:** 2026-12-02  
**Scope:** Safe DB rollout + non-AI workflow completion  
**AI:** Groq/Qwen **DEFERRED BY FOUNDER** — no key requests, no provider calls  
**Production:** **Not** declared ready. Final independent production audit **not** run.

Preflight: `docs/operations/PHASE_15_PREFLIGHT.md`

---

## Classification legend

1. **IMPLEMENTED AND TESTED**  
2. **DEPLOYED AND LIVE VERIFIED**  
3. **IMPLEMENTED BUT NOT DEPLOYED**  
4. **EXTERNALLY BLOCKED**  
5. **NOT IMPLEMENTED**  
6. **DEFERRED BY FOUNDER**

---

## Migration + backup

| Item | Status |
| --- | --- |
| Pre-0016 backup | `backups/hireasian-pre-0016-20261202T043859Z.dump` · 4 388 295 B · SHA-256 `1f50aac8…f79c44` |
| Pre-0020 backup | `backups/hireasian-pre-0020-20261202T044551Z.dump` · 4 395 149 B · SHA-256 `be8a0b83…bf2bd81c65` |
| Starting DB revision | `20261202_0014` |
| Ending DB revision | **`20261202_0020` (head)** |
| Applied | 0015 ai_usage → 0016 auth_tokens → 0017 refresh → 0018 notifications → 0019 interviews → 0020 org deletion |
| Destructive ops | **None** (additive only) |
| Volumes deleted / DB reset | **No** |

Note: Host `127.0.0.1:5432` is shadowed by a local Postgres; migrations were applied via **Compose API container** on the Docker network.

---

## API deployment

| Item | Status |
| --- | --- |
| Rebuild | `docker compose build api` then `up -d --no-deps api` (twice: after 0016, after 0020) |
| Image | `hireasian-api` `sha256:deea0bd4…` (final) |
| Health | `GET /api/v1/health` → 200 |
| Container vs host | `refresh_session.py`, `notifications.py`, `auth/refresh` present |
| Frontend / Expo / Redis / Typesense / Postgres / worker | Preserved (worker not rebuilt) |
| Live smoke | register+refresh, notifications empty list, jobs `country_code=SG` filter |

---

## Feature matrix

| Feature | Classification |
| --- | --- |
| Alembic 0015–0020 | **DEPLOYED AND LIVE VERIFIED** |
| Password reset / email verify APIs | **DEPLOYED AND LIVE VERIFIED** (email delivery **EXTERNALLY BLOCKED**) |
| Candidate auth rate limits | **IMPLEMENTED AND TESTED** (deployed with API) |
| JWT refresh rotation + reuse detection + logout | **DEPLOYED AND LIVE VERIFIED** |
| Password-reset invalidates refresh | **IMPLEMENTED AND TESTED** |
| Resume delete | **DEPLOYED AND LIVE VERIFIED** |
| In-app notifications API + preferences | **DEPLOYED AND LIVE VERIFIED** (empty inbox honest) |
| Notifications mobile UI | **IMPLEMENTED AND TESTED** (API live empty inbox; UI wired, not deep browser-asserted) |
| Discover filters UI | **DEPLOYED AND LIVE VERIFIED** (API `country_code` smoke + Expo Filters sheet browser-verified) |
| ATS interview schedule/update/cancel | **IMPLEMENTED AND TESTED** (deployed with API) |
| Candidate interview-status endpoint | **IMPLEMENTED AND TESTED** |
| Org export (owner/admin) | **IMPLEMENTED AND TESTED** |
| Org deletion request (owner, pending) | **IMPLEMENTED AND TESTED** |
| External calendar sync / invite email | **NOT IMPLEMENTED** / **EXTERNALLY BLOCKED** |
| Live Groq/Qwen | **DEFERRED BY FOUNDER** |
| Real Resend / payments | **EXTERNALLY BLOCKED** |

---

## Tests (host pytest)

| Suite | Result |
| --- | --- |
| Full API | **147 passed, 1 skipped** |
| Auth refresh | 6 passed (within full suite) |
| Notifications | passed |
| Interviews + export | passed |

Offline AI evaluation snapshot: **unchanged**.

---

## Remaining blockers / operator actions

1. `RESEND_API_KEY` for transactional email (reset/verify/invite).  
2. Payment provider for real subscriptions.  
3. Founder decision required to resume Groq activation.  
4. Deeper notifications mobile UAT.  
5. Employer interview UI screen (API ready; web UI not built this phase).  
6. Persist `refresh_token` in mobile session store for rotation after relaunch.  

## Recommended next phase

Phase 16: Employer interview calendar UI + deletion-request ops console; harden refresh on mobile session store; optional Resend when credentials arrive — still no production audit until staging criteria met.
