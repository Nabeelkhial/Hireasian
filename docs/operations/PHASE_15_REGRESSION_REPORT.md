# Phase 15 — Regression report

**Updated:** 2026-12-02  
**AI calls:** None  
**Offline eval snapshot:** Unchanged (`991ffb0f…dbc849`)

## Environment

| Service | Status after Phase 15 |
| --- | --- |
| API | Rebuilt, healthy, Alembic **0020** |
| Postgres / Redis / Typesense | Preserved |
| Worker | Preserved (not rebuilt) |
| Web `:3000` / Expo `:8081` | Preserved HTTP 200 |

## Backups

| File | Size | SHA-256 |
| --- | --- | --- |
| `backups/hireasian-pre-0016-20261202T043859Z.dump` | 4388295 | `1f50aac8e4ba187684c5165ea6016e1652d2b3612975ffc424ce1ba9e6f79c44` |
| `backups/hireasian-pre-0020-20261202T044551Z.dump` | 4395149 | `be8a0b83f0df18c8b9e482d1a927fd36d2cbe3654d0afa8564a317bf2bd81c65` |

## Automated tests

```bash
cd services/api
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 uv run pytest -q
```

**Result: 147 passed, 1 skipped** (reconfirmed 2026-12-02, 35.23s)

Focused suites exercised within that run include:
- `test_auth_security.py`
- `test_auth_refresh.py`
- `test_notifications.py`
- `test_phase15_interviews_export.py`
- resume / employer / marketplace suites

## Live container verification (not host-only)

| Check | Result |
| --- | --- |
| Health | 200 |
| Register returns `refresh_token` | Yes |
| `POST /auth/refresh` rotates | Yes |
| `GET /notifications` empty honest | Yes (`total` 0) |
| `GET /jobs?country_code=SG` | Yes |
| Password-reset request delivery | `blocked` without Resend |

## Browser

| Surface | Viewport | Result |
| --- | --- | --- |
| Expo Discover (`:8081/discover`) | Mobile web | Job card + Pass / Priority save / Interested; **Filters** sheet opens with country, workplace, employment, seniority, salary/currency, skills, company, sort; Clear / Apply present |
| Notifications UI | — | API-wired; not deep browser-asserted this pass |
| Employer interview UI | — | API only — no new screen this phase |
| Web `:3000` | Desktop | HTTP 200 preserved |

## Product safety checks

| Check | Status |
| --- | --- |
| No fake notification SAMPLE rows | Pass (API-backed empty) |
| No fake email `sent` without Resend | Pass |
| No hard org delete | Pass (pending request only) |
| No AI provider calls | Pass |
| No volume wipe / downgrade recovery | Pass |
