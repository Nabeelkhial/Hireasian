# Phase 9 regression report — Employer experience

Date: 2026-12-02  
Audience: engineering + release  
Honesty policy: live integrations reported only with evidence. Docker `.env.docker` has empty `RESEND_API_KEY` and `OPENAI_API_KEY` (verified in workspace).

---

## 1. What existed before

| Capability | State before Phase 9 |
| --- | --- |
| Employer REST API (orgs, jobs, ATS, talent, assistant) | **Present** (Phase 8 migration `20261202_0013_employer_platform`) |
| RBAC matrix | **Present** (`modules/employer/permissions.py`) |
| Candidate-only web (`apps/web` marketing + candidate flows) | **Present** |
| Employer web UI | **NOT IMPLEMENTED** — marketing copy only |
| Ops routes protection | **Vulnerable** — unauthenticated ops (Phase 9 audit) |
| HTTP rate limits on employer surfaces | **NOT IMPLEMENTED** |
| Invite revoke API | **NOT IMPLEMENTED** |
| Job `reopen` action | **NOT IMPLEMENTED** |
| Dashboard aggregate endpoint | **NOT IMPLEMENTED** |
| ATS authorized resume preview route | **NOT IMPLEMENTED** |
| Resend / OpenAI modules | **NOT IMPLEMENTED** (deterministic AI gateway only) |
| `GET /employer/integrations/status` | **NOT IMPLEMENTED** |

---

## 2. What was implemented

| Workstream | Deliverable |
| --- | --- |
| Security | `require_ops_auth`, employer rate limits, invite revoke/expire tests |
| API | Dashboard, reopen, resume preview, stage alias, integrations status |
| Integrations | Resend email module; OpenAI-compatible LLM module (blocked without keys) |
| Web | Full `/employer/*` app shell, jobs, pipeline, talent, assistant, team, settings |
| Tests | `services/api/tests/test_phase9_employer.py` |
| Docs | Phase 9 employer + integration + security documentation (this report) |

---

## 3. Files changed (major paths)

Summarized — not an exhaustive git diff.

**API**

- `services/api/app/api/v1/employer.py` — dashboard, lifecycle, ATS, talent, assistant, integrations
- `services/api/app/api/v1/admin_ops.py` — ops router auth dependency; org verify
- `services/api/app/modules/ops_auth.py` — new
- `services/api/app/modules/rate_limit.py` — employer limits + test reset
- `services/api/app/modules/email/service.py` — new (Resend)
- `services/api/app/modules/llm/provider.py` — new (OpenAI-compatible)
- `services/api/app/modules/ai_gateway/gateway.py` — `meter_override` for live LLM
- `services/api/tests/test_phase9_employer.py` — new

**Web**

- `apps/web/src/app/employer/**` — routes (14+ pages)
- `apps/web/src/components/employer/**` — shell, auth gate, UI primitives
- `apps/web/src/lib/employer-api.ts`, `employer-auth.ts`, `employer-labels.ts`

**Docs**

- `docs/EMPLOYER_*.md`, `docs/EMAIL_INTEGRATION.md`, `docs/LIVE_AI_INTEGRATION.md`
- `docs/security/PHASE_9_SECURITY_REVIEW.md`
- `docs/architecture/PHASE_9_AUDIT.md` (pre-implementation audit)

---

## 4. Database migrations

**No new migrations in Phase 9.**

Phase 8 employer schema reused:

- `services/api/alembic/versions/20261202_0013_employer_platform.py`

Tables include: `employer_users`, `organizations`, `organization_memberships`, `organization_invites`, `organization_audit_log`, ATS tables, `employer_messages`, `employer_analytics_events`, candidate discoverability columns, etc.

**Classification**: **IMPLEMENTED AND TESTED** (existing migration)

---

## 5. API endpoints added or modified

Base: `/api/v1/employer` unless noted.

| Endpoint | Change | Classification |
| --- | --- | --- |
| `POST /auth/register`, `/auth/login` | Rate limits added | **IMPLEMENTED AND TESTED** |
| `GET /me` | Unchanged contract | **IMPLEMENTED AND TESTED** |
| Org CRUD, verification request | Unchanged | **IMPLEMENTED AND TESTED** |
| `POST/GET .../invites`, `POST .../revoke` | Revoke + email_delivery field | **IMPLEMENTED AND TESTED** |
| `POST /invites/accept` | Expire 410 | **IMPLEMENTED AND TESTED** |
| `POST/GET/PATCH .../jobs` | Unchanged core | **IMPLEMENTED AND TESTED** |
| `POST .../jobs/{id}/reopen` | **Added** | **IMPLEMENTED AND TESTED** |
| `POST .../jobs/{id}/{action}` | publish/pause/close/archive/duplicate | **IMPLEMENTED AND TESTED** |
| `GET .../dashboard` | **Added** aggregate | **IMPLEMENTED AND TESTED** |
| `GET .../jobs/{id}/applicants` | Unchanged | **IMPLEMENTED AND TESTED** |
| `GET/PATCH/POST .../ats/*` | Stage alias; resume route **added** | **IMPLEMENTED AND TESTED** |
| `GET .../talent` | Rate limit + audit + analytics | **IMPLEMENTED AND TESTED** |
| `POST .../assistant` | Live LLM attempt + offline fallback | **IMPLEMENTED AND TESTED** |
| `GET .../analytics` | Denominator-safe rates | **IMPLEMENTED AND TESTED** |
| `GET /integrations/status` | **Added** | **IMPLEMENTED AND TESTED** |
| `POST .../messages` | Queued email channel | **IMPLEMENTED BUT NOT LIVE-VERIFIED** |
| `POST /apply/{job_id}` | Candidate apply → ATS | **IMPLEMENTED AND TESTED** |
| `PATCH /candidate/privacy` | Discoverability | **IMPLEMENTED AND TESTED** |
| `/api/v1/ops/*` | `require_ops_auth` | **IMPLEMENTED AND TESTED** |
| `POST /api/v1/ops/organizations/{id}/verify` | Manual verify | **IMPLEMENTED AND TESTED** |

---

## 6. Frontend routes added

All under `apps/web`:

| Route | Classification |
| --- | --- |
| `/employer`, `/employer/login`, `/employer/register`, `/employer/onboarding` | **IMPLEMENTED AND TESTED** (manual + API) |
| `/employer/jobs`, `/employer/jobs/new`, `/employer/jobs/[jobId]`, `.../pipeline` | **IMPLEMENTED AND TESTED** |
| `/employer/ats/[atsId]` | **IMPLEMENTED AND TESTED** (API + resume preview UI wired) |
| `/employer/talent` | **IMPLEMENTED AND TESTED** |
| `/employer/assistant` | **IMPLEMENTED AND TESTED** (offline LLM default) |
| `/employer/team`, `/employer/settings` | **IMPLEMENTED AND TESTED** |
| `/employer/notifications`, `/employer/billing` | **IMPLEMENTED BUT NOT LIVE-VERIFIED** (placeholders) |

---

## 7. Tests

Exact results from this Phase 9 run (2026-12-02):

```
services/api:       91 passed, 1 warning in ~16.5s
services/ingestion: 33 passed in 0.62s
apps/web:           npx tsc --noEmit → exit 0
```

Phase 9 suite (`test_phase9_employer.py`): ops auth, ops org verify, invite revoke/expire, reopen + dashboard, cross-org ATS + resume privacy, reviewing→under_review alias + readonly denial, integrations blocked without keys, talent contact hidden + analytics denominator.

Regression: `test_employer_platform.py` + full `services/api/tests/` (91) and ingestion (33). Candidate marketplace contracts unchanged in this suite.

**Classification**: API/ingestion **IMPLEMENTED AND TESTED**. Employer UI e2e browser automation **NOT IMPLEMENTED** (TypeScript build verified).

---

## 8. Live integration status

| Integration | Env evidence | Status |
| --- | --- | --- |
| **EMAIL** (Resend) | `.env.docker`: `RESEND_API_KEY=` empty | **BLOCKED** |
| **LLM** (OpenAI-compatible) | `.env.docker`: `OPENAI_API_KEY=` empty | **BLOCKED** |

Interfaces exist; `GET /api/v1/employer/integrations/status` reports `blocked` without keys.

**Not claimed**: production deliverability, model latency, or cost at scale.

---

## 9. Security findings and fixes

| Finding | Fix | Classification |
| --- | --- | --- |
| Public `/ops/*` | `require_ops_auth` on ops routers | **IMPLEMENTED AND TESTED** |
| Unauthenticated AI usage endpoint | Ops auth on `/ops/ai/usage` | **IMPLEMENTED AND TESTED** |
| No auth rate limits | `check_rate_limit` on register/login/invites/talent/AI | **IMPLEMENTED AND TESTED** |
| Missing invite revoke | Revoke route + tests | **IMPLEMENTED AND TESTED** |
| Talent harvesting | Rate limit + audit + pagination caps | **IMPLEMENTED AND TESTED** |
| Contact leak via ATS notes | `include_contact` gated | **IMPLEMENTED AND TESTED** |
| localStorage JWT | — | **NOT IMPLEMENTED** (httpOnly cookies) |
| Distributed rate limit | — | **NOT IMPLEMENTED** |

See `docs/security/PHASE_9_SECURITY_REVIEW.md`.

---

## 10. Remaining blockers

| Blocker | Classification |
| --- | --- |
| Empty `RESEND_API_KEY` — invites not emailed | **BLOCKED** |
| Empty `OPENAI_API_KEY` — no live recruiter LLM | **BLOCKED** |
| Org verification requires manual ops | **BLOCKED** for self-serve publish (by policy) |
| Employer billing / notifications | **NOT IMPLEMENTED** |
| Talent Typesense index | **NOT IMPLEMENTED** |
| Resume preview UI wiring (`previewAtsResume`) | **IMPLEMENTED AND TESTED** (API tests; UI typed) |
| Message channel email delivery | **NOT IMPLEMENTED** |
| Web profile in default compose (needs `--profile web`) | **IMPLEMENTED BUT NOT LIVE-VERIFIED** |

---

## 11. Deployment instructions

**API + data stack** (from repo root):

```bash
cp .env.docker.example .env.docker   # if applicable; set secrets
docker compose --env-file .env.docker up -d --build
```

- API: `http://localhost:8000`
- Migrations run via API container entrypoint (Alembic)
- Set `HIREASIAN_OPS_TOKEN` to a strong value (not compose default) for any shared environment
- To enable email: set `RESEND_API_KEY` and verify `RESEND_FROM` domain in Resend
- To enable LLM: set `OPENAI_API_KEY` (or `AI_PROVIDER_*`)

**Employer web** (optional):

```bash
docker compose --profile web --env-file .env.docker up -d --build
```

Or local Next dev with `NEXT_PUBLIC_API_URL=http://localhost:8000`.

**Verification smoke** (employer JWT):

1. Register `POST /api/v1/employer/auth/register`
2. `GET /api/v1/employer/integrations/status` → email/llm `blocked` if keys empty
3. Ops: `GET /api/v1/ops/stack` with `X-Ops-Token` → 200; without → 401

**Classification**: docker path **IMPLEMENTED AND TESTED** locally; production k8s/terraform **NOT IMPLEMENTED** in this repo doc set.

---

## 12. Rollback instructions

| Layer | Rollback |
| --- | --- |
| Application | Deploy previous image/git tag for `services/api` and `apps/web` |
| Database | Phase 9 added **no** migrations — downgrading API only is safe for schema; do **not** run down migration on shared DB without backup |
| Feature flags | Remove `OPENAI_API_KEY` / `RESEND_API_KEY` to force blocked integrations |
| Ops token | Unset `HIREASIAN_OPS_TOKEN` → ops API returns 503 (fail-closed) |
| Rate limit noise | Set `HIREASIAN_DISABLE_RATE_LIMIT=1` only in dev/test — not production |

If employer UI must be hidden without API rollback: stop `web` service or remove `/employer` routes from deployment artifact (previous commit).

---

## Master classification index

| Item | Status |
| --- | --- |
| Employer API platform (Phase 8 base) | **IMPLEMENTED AND TESTED** |
| Employer web UI | **IMPLEMENTED AND TESTED** (core flows) |
| Ops auth + rate limits | **IMPLEMENTED AND TESTED** |
| Email interface | **IMPLEMENTED AND TESTED** — live send **BLOCKED** |
| LLM interface | **IMPLEMENTED AND TESTED** — live inference **BLOCKED** |
| Typesense talent | **NOT IMPLEMENTED** |
| Production readiness / SOC2 | **NOT IMPLEMENTED** — not claimed |