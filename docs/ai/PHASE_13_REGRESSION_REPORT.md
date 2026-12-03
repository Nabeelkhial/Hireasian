# Phase 13 — Regression report

**Date**: 2026-12-02  
**Honesty**: Live numbers only from executed calls. No fabricated pass/fail.

## Test commands

```bash
cd services/api
.venv/bin/pytest tests/test_phase13_ai.py -v -m "not live_groq"
.venv/bin/pytest tests/test_intelligence_api.py tests/test_phase9_employer.py::test_integrations_status_blocked_without_keys -q
GROQ_API_KEY=*** .venv/bin/pytest tests/test_phase13_ai.py::test_live_groq_smoke -v
```

## Results

| Suite | Result |
| --- | --- |
| `test_phase13_ai.py` (mocked, 13 tests) | **13 passed** |
| `test_live_groq_smoke` | **PASSED** (live) |
| `test_intelligence_api.py` | **6 passed** |
| `test_integrations_status_blocked_without_keys` | **PASSED** |

### Provider (mocked)

| Case | Status |
| --- | --- |
| Blocked without key | PASS |
| Successful response | PASS |
| Auth 401 | PASS |
| Invalid model 404 | PASS |
| HTTP 429 retries | PASS |
| HTTP 500 | PASS |
| Timeout | PASS |
| Invalid JSON | PASS |
| Tool call parsing | PASS |
| Secret redaction | PASS |

### Candidate / resume / security (mocked)

| Case | Status |
| --- | --- |
| Career live path + injection guard | PASS |
| Resume enrichment (uncertain, no overwrite) | PASS |
| Tool allowlist denial | PASS |

### Live Groq smoke (executed)

| Metric | Value |
| --- | --- |
| Status | ok |
| Provider | groq |
| Model | qwen/qwen3.8-27b |
| Latency | **216.4 ms** (report prompt); earlier probe ~265 ms |
| Tokens | in 34 / out 35 / total 69 |
| Request id | `chatcmpl-1aef5f97-77bb-46a6-91e3-b1229733161c` |
| Text preview | Fast AI inference is critical for hiring products… |

## API / product regression notes

- match-1.0 untouched.
- Assistant response schemas preserved (`answer`, `facts`, `disclaimer`, …).
- Offline handlers still used when provider blocked/failed.
- Employer integrations status reports Groq when configured.

## Web regression

Not re-run in browser this phase. Employer/candidate assistant UI contracts unchanged (same endpoints). Status: **IMPLEMENTED BUT NOT LIVE VERIFIED** for web UI with Groq.

## Known issues

1. Pasted Groq API key in chat must be **rotated**.
2. Streaming chat API not exposed.
3. Org-level hard token quotas are summary-only (no automatic hard cut yet beyond existing rate limits).
4. Cost figures are estimates only.
