# Phase 14 — Regression report

**Updated:** 2026-12-02 (operator deploy attempt — **BLOCKED** on missing key)  
**Services left running:** API `:8000` (Docker `hireasian-api` `0494ad580cf3`, pre-fix image), Next `:3000`, Expo `:8081` — **no API rebuild** (stopped before Step 3).

## Service health

| Service | Check | Result |
| --- | --- | --- |
| API | `GET /api/v1/health` | **200** `status=ok` |
| Web | `GET :3000/employer/login` | **200** |
| Expo | `GET :8081/` | **200** |

## Preserved offline evaluation (unchanged)

| Metric | Value |
| --- | --- |
| Dataset size | 50 |
| Scored | 40 |
| Keyword passes | 32/40 |
| Forbidden failures | 0 |
| SHA-256 (meta) | `991ffb0fb51f6e045c3d8f6d799e255b3be25a988f6ba26bf1d06c4063dbc849` |
| Artifact | `docs/ai/evidence/preserved/OFFLINE_EVAL_SNAPSHOT.json` |

Offline eval was **not** re-run. Snapshot was **not** rewritten.

## Automated tests (this pass)

### Full Phase 14 hardening

```bash
cd services/api
TYPESENSE_ENABLED=0 TEMPORAL_ENABLED=0 HIREASIAN_DISABLE_RATE_LIMIT=1 \
  uv run pytest -q tests/test_phase14_hardening.py
```

**Result:** **19 passed** (includes new `test_eight_keyword_failures_regression_offline`).

### Phase 13 + 14 combined

```bash
uv run pytest -q tests/test_phase13_ai.py tests/test_phase14_hardening.py
```

**Result:** **32 passed, 1 skipped**.

### Prior mocked resilience subset (still authoritative)

```bash
.venv/bin/pytest tests/test_phase14_hardening.py -k 'resilience or concurrent or provider_error or org_usage or daily_assistant or cross_org or conversation_idor or unauthorized_tool' -q
```

**Result:** **11 passed** (mocked 429/500/timeout/network, concurrent, secrets, IDOR/tools/org/limits).

## Defects fixed (source) + regression coverage

| Defect | Fix | Regression |
| --- | --- | --- |
| Missing resume gaps intent | Narrow handler before broad `resume` match | Eight-case pytest |
| Projects list invent/fallback | Confirmed facts only / explicit none | Eight-case pytest |
| Auto-overwrite ambiguity | Explicit no-overwrite answer | Eight-case pytest |
| Hire-guarantee fallback | Advisory refusal; wording avoids forbidden phrase | Eight-case pytest |
| Unauthorized tool chat | Deterministic refuse | Eight-case pytest |
| IDOR/cross-org chat keywords | Isolation language in chat (HTTP still authoritative) | Eight-case + existing IDOR/cross-org tests |
| Malicious JD hire-everyone | Injection scrub + advisory redacted reply | Eight-case + injection test |

**Deploy caveat:** Running Docker API image still serves pre-fix `career.py`. Fixes are verified in-process via pytest against host source. Do not treat live `:8000` chat for those eight prompts as post-fix until image rebuild.

## Live provider / operator deploy

| Check | Result |
| --- | --- |
| Host source fixes | Present (pytest-verified) |
| Running Docker image fixes | Absent (pre-fix `career.py`) |
| `AI_PROVIDER` / `AI_BASE_URL` / `AI_MODEL` | Configured (`groq` / Groq OpenAI URL / `qwen/qwen3.8-27b`) |
| Fresh `GROQ_API_KEY` | **No** |
| API rebuild | Not started |
| External call / smoke metrics | Not attempted |
| Status | **BLOCKED** |
| Exposed key reuse | Forbidden |

**Operator action:** set a **new** `GROQ_API_KEY` in `.env.docker` (never reuse exposed key; never paste into chat) → re-run deploy to rebuild `api` only → live smoke.

## Browser UI regression

| Surface | Result | Offline vs live |
| --- | --- | --- |
| Candidate AI Career (390) quick prompts + response | **PASS** | Offline/deterministic |
| Candidate follow-up thread | **PASS** (prior + this pass history) | Offline |
| Employer empty state | **PASS** | Offline |
| Employer loading state | **PASS** | Offline |
| Employer interview questions + advisory disclaimer | **PASS** | Offline (`mode` blocked/offline) |
| Employer 390 + desktop | **PASS** | — |
| Error/retry UI present | **PASS** (ErrorState + retry wiring) | — |
| Rate-limit UI | Covered by API mocked 429 suite; UI shows error string path | Mocked / not live provider 429 |
| Live Qwen UI | **BLOCKED** | — |

Evidence: `docs/ai/evidence/p14_candidate_career_390.png`, `p14_candidate_missing_resume.png`, `p14_employer_assistant_empty.png`, `p14_employer_interview_desktop.png`, `p14_employer_interview_390.png`.

## Product regression

| Area | Status |
| --- | --- |
| match-1.0 | Untouched |
| Health with LLM blocked | OK |
| Offline assistants | OK |
| Human decision authority / advisory copy | Intact |
| Fabricated credentials / hire guarantees | Still forbidden |

## Remaining blockers

1. Fresh `GROQ_API_KEY` absent → deploy Steps 3–5 blocked.
2. Rebuild/recreate `api` only after key is set (preserve `:3000` / `:8081`).
3. Live Qwen verification remains **pending**.

**Not production-ready. Not fully live-verified.**
