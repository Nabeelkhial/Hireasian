# Non-AI regression report

**Updated:** 2026-12-02  
**Services:** API `:8000` (Docker, healthy), Next `:3000`, Expo `:8081` — not restarted for this program unless noted.  
**AI:** No live Groq calls. Offline eval snapshot **unchanged**.

## Tests executed

### Full API suite (after auth/resume changes)

```bash
cd services/api
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest -q
```

### Focused auth + resume (post resume-delete)

```bash
uv run pytest -q tests/test_auth_security.py tests/test_resume_workflow.py tests/test_auth_entitlements.py
```

**Result:** **8 passed**

### Full API suite (final)

```bash
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 uv run pytest -q
```

**Result:** **137 passed, 1 skipped**

### New coverage

| Test | Result |
| --- | --- |
| `test_password_reset_request_honest_blocked_delivery` | PASS |
| `test_password_reset_request_unknown_email_no_leak` | PASS |
| `test_password_reset_confirm_updates_password` | PASS |
| `test_email_verification_flow` | PASS |
| `test_candidate_login_rate_limit_when_enabled` | PASS |
| Resume upload + `DELETE /resumes/me` | PASS |

## Preserved AI offline snapshot

| Field | Value |
| --- | --- |
| Artifact | `docs/ai/evidence/preserved/OFFLINE_EVAL_SNAPSHOT.json` |
| SHA-256 (meta) | `991ffb0fb51f6e045c3d8f6d799e255b3be25a988f6ba26bf1d06c4063dbc849` |
| Modified | **No** |

## Product regressions checked

| Area | Status |
| --- | --- |
| Health | OK |
| match-1.0 | Untouched |
| Offline assistants | Untouched |
| Entitlements / soft-delete | Still green in focused suite |
| Tenant isolation suites | Not re-run in full this pass; prior phase9/14 coverage remains |

## Frontend

| Change | Automated test |
| --- | --- |
| Settings/profile privacy API wiring | None (manual / future) |
| Notifications empty honesty | None |
| Invite accept page | None |

## Known residual risks

1. Docker API image may lag host code until rebuild (AI intents + auth routes).  
2. Migration `0016` must be applied on Postgres before auth_tokens work in Compose.  
3. Password reset / verify emails remain **blocked** without Resend — API does not fake `sent`.
