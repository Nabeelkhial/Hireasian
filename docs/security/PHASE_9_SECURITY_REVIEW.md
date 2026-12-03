# Phase 9 security review

Review date: 2026-12-02  
Scope: employer platform APIs, ops surface, email/LLM interfaces, talent discovery, ATS privacy.  
This is an engineering review — not a penetration test or compliance certification.

## Ops authentication

**Module**: `services/api/app/modules/ops_auth.py`

| Requirement | Implementation |
| --- | --- |
| Secret | `HIREASIAN_OPS_TOKEN` environment variable |
| Headers | `X-Ops-Token` or `Authorization: Bearer <token>` |
| Missing token config | **503** `Ops API disabled — HIREASIAN_OPS_TOKEN not configured` |
| Invalid token | **401** `Ops authorization required` |
| Comparison | `hmac.compare_digest` (timing-safe) |

**Consumers**:

- `admin_ops.py` — router-level `dependencies=[Depends(require_ops_auth)]`
- `intelligence.py` — `GET /api/v1/ops/ai/usage`

Docker compose default: `HIREASIAN_OPS_TOKEN` set to dev placeholder — **must rotate for any shared/staging/prod**.

**Finding (Phase 9 audit)**: unauthenticated `/ops/*`  
**Status**: **FIXED** — covered by `test_ops_requires_token` in `test_phase9_employer.py`

**Classification**: **IMPLEMENTED AND TESTED**

## Rate limiting

**Module**: `services/api/app/modules/rate_limit.py` (in-process sliding window per key)

Disable flag: `HIREASIAN_DISABLE_RATE_LIMIT=1` (tests only).

| Surface | Key pattern | Limit | Window |
| --- | --- | --- | --- |
| Employer register | `employer_register:{ip}` | 10 | 3600s |
| Employer login | `employer_login:{ip}` | 30 | 900s |
| Org invites | `employer_invite:{org_id}:{ip}` | 20 | 3600s |
| Talent search | `employer_talent:{org_id}:{user_id}` | 60 | 60s |
| Talent search (IP) | `employer_talent_ip:{ip}` | 120 | 60s |
| Recruiter AI | `employer_ai:{org_id}:{user_id}` | 30 | 60s |
| Recruiter AI (IP) | `employer_ai_ip:{ip}` | 60 | 60s |

Exceeded → **429** with explanatory `detail`.

**Finding (Phase 9 audit)**: no HTTP rate limits  
**Status**: **FIXED** on listed surfaces

**Limitations (remaining)**:

- Single-process memory buckets — **not** shared across API replicas without Redis migration
- No global WAF/CDN rate limit in repo

**Classification**: core limits **IMPLEMENTED AND TESTED**; distributed limiter **NOT IMPLEMENTED**

## Invites: revoke, expire, token handling

| Control | Behavior |
| --- | --- |
| Expiry | 14 days from create; accept returns **410** when expired |
| Revoke | `POST .../invites/{invite_id}/revoke` sets `revoked_at`; accept returns **404** |
| Email match | Accept requires authenticated user email == invite email |
| Token in API response | Returned for out-of-band share; documented not to imply email delivery |
| Email send | `email_delivery` reflects Resend result; **blocked** without `RESEND_API_KEY` |

**Classification**: **IMPLEMENTED AND TESTED**

## RBAC and readonly role

**Module**: `services/api/app/modules/employer/permissions.py`

`readonly` may read org, jobs, ATS, analytics; **cannot** `jobs.write`, `jobs.publish`, `ats.write`, `ats.reject`, `talent.search`, `messages.write`, `members.*`, `agents.manage`, `audit.read`.

Verified: readonly cannot PATCH ATS stage (`test_stage_alias_reviewing_and_readonly`).

**Classification**: **IMPLEMENTED AND TESTED**

## JWT separation

- Employer tokens minted via `mint_employer_access_token` (`typ=employer`)
- Candidate tokens unchanged
- Employer routes use `get_current_employer_user`

Cross-token use should fail at dependency layer (expand regression as needed).

**Classification**: **IMPLEMENTED AND TESTED** (baseline)

## Contact and resume privacy

| Rule | Enforcement |
| --- | --- |
| Talent search | No PII in response; meta `contact_hidden` |
| ATS list | `candidate_summary` only unless unlock |
| ATS detail / resume | Contact + resume only when `resume_unlocked` |
| Resume GET | **403** when locked; audit when viewed |

**Finding (audit)**: notes POST leaking email  
**Status**: **FIXED** — `include_contact` gated on `resume_unlocked`

**Cross-org ATS access**: **403/404** tested.

**Classification**: **IMPLEMENTED AND TESTED**

## Audit events

`write_audit` records org actions including:

- Org/job lifecycle, invites, membership
- `talent.searched`, `assistant.invoked`, `ats.stage_changed`, `ats.resume_viewed`
- Readable via `GET /orgs/{org_id}/audit` (`audit.read` — owner/admin only)

**Classification**: **IMPLEMENTED AND TESTED**

## Email and LLM honesty

| Integration | Without key |
| --- | --- |
| Email | `status: blocked` — never `sent` |
| LLM | `status: blocked` — offline handlers only |
| `GET /employer/integrations/status` | Exposes blocked state to authenticated employers |

**Classification**: **IMPLEMENTED AND TESTED**

## Remaining risks / not fixed in Phase 9

| Risk | Severity | Status |
| --- | --- | --- |
| `localStorage` employer JWT (XSS steals session) | Medium | **NOT IMPLEMENTED** httpOnly cookie session |
| Invite token in JSON response | Low–Medium | Accepted MVP; rate-limited |
| Talent Postgres scan (500 row cap) | Medium ops | Mitigated by rate limit + audit; not cryptographic |
| Employer message `channel=email` | Low | **NOT IMPLEMENTED** — queued only, no ESP call |
| Billing/notifications UI | Low | Placeholders only |
| Distributed rate limiting | Medium at scale | **NOT IMPLEMENTED** |
| Automated org verification | Product | **NOT IMPLEMENTED** — manual ops route only |

## Summary table

| Area | Fixed in Phase 9 | Remaining |
| --- | --- | --- |
| Ops auth | Yes | Rotate dev token in real deploys |
| Rate limits | Yes (employer surfaces) | Multi-instance + edge limits |
| Invite lifecycle | Yes | — |
| Readonly RBAC | Yes | — |
| Contact privacy | Yes | Resume preview UI wiring |
| Live email/LLM | Interfaces | Keys empty → **BLOCKED** |