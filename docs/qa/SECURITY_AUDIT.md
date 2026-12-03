# Security Audit (Non-destructive)

**Scope:** Local Docker API + code review of authz/matching scrub  
**Out of scope:** Destructive pentest, production, other tenants’ real data

## Findings

| ID | Area | Result | Notes |
| --- | --- | --- | --- |
| SEC-01 | IDOR applications | **PASS** | Other user’s JWT → `GET /applications/{id}` returns **404** |
| AUTH-07 | Unauthenticated me | **PASS** | 401 |
| APPLY-06 / SEC-04 | Webhook auth | **PASS** | Missing secret → 401 |
| SEC-02 | Job search injection | **PASS** | `q=' OR 1=1--` returned 0 jobs (no dump) |
| RESUME-03/04 | Upload validation | **PASS** | Size + extension enforced |
| SET-03/04 | Soft-delete | **PASS** | Session blocked after delete |
| MATCH scrub | Ranking inputs | **PASS (code)** | `assert_no_protected_attrs` + `scrubbed_profile_view` |
| SEC-03 | Stored XSS vector | **FAIL P2** | Name accepts `<script>...` |
| JWT secret | Config | **OK for local** | Dev secret in `.env.docker` — must change for any shared env |
| Password reset | — | **N/A** | Not implemented (no token leak surface) |
| Rate limit login | — | **NOT TESTED / likely absent** | No evidence of lockout after failed logins |
| CSRF | SPA Bearer | **N/A-ish** | Mobile uses Authorization header; classic cookie CSRF less relevant |
| Resume file auth | Download | **PASS intent** | Authenticated me-scoped download; cross-user path not exposed by ID |

## Recommendations (priority)

1. Sanitize/reject HTML in candidate text fields (P2).  
2. Add login rate limiting / lockout messaging (P2).  
3. Ensure production JWT/webhook secrets are unique and rotated.  
4. Keep Typesense / uploads off public internet without auth.  
5. Do not log resume text or tokens in worker logs (spot-check ops).

## Explicitly not claimed

No guarantee of production hardening. This is a local authorized QA pass only.
