# Phase 14 — Implementation plan

**Date**: 2026-12-02  
**Depends on**: Phase 13 GroqCloud + `qwen/qwen3.8-27b` integration

---

## Completed in Phase 13 (reuse — do not rebuild)

| Component | Location | Notes |
| --- | --- | --- |
| Groq OpenAI-compatible provider | `modules/llm/provider.py` | UA, retry, request ids, redaction |
| Gateway + meter | `modules/ai_gateway/gateway.py` | Schema validation; in-memory meter |
| Persistent usage | `models/ai_usage.py` + Alembic `0015` | Ops summaries |
| Candidate assistant | `modules/assistant/career.py` + mobile `career.tsx` | Deterministic + live enrich |
| Employer assistant | `employer.py` + web `/employer/assistant` | Live + offline task handlers |
| Resume enrichment | `resume_intel.py` | No profile overwrite |
| Tool allowlist | `modules/ai_tools/*` | Auth context + max 4 loops |
| Security scrub | `modules/assistant/security.py` | Injection + untrusted docs |
| Tests | `tests/test_phase13_ai.py` | Mocked + optional live smoke |

---

## Outstanding issues (actual)

1. **Key rotation BLOCKED** — configured `GROQ_API_KEY` in `.env.docker` still matches the chat-exposed key and still authenticates successfully against Groq. Git history scan of recent objects: 0 matches; workspace scan: 0 tracked matches; `.env.docker` is gitignored. Live UI/provider verification that requires a **rotated** key cannot be marked complete until ops rotates and configures a new secret.
2. **Browser / mobile UI not live-verified** with Qwen responses.
3. **No 50-case evaluation dataset** with scored outcomes.
4. **Security suite incomplete** (resume/JD injection corpus, IDOR, concurrent limits).
5. **Org usage hard limits** not enforced beyond rate limits + summaries.
6. **Streaming** undecided vs UI (current UIs wait for full response — likely NOT REQUIRED).
7. **Performance percentiles** not measured under concurrency.
8. Migration `0015` may not be applied on all running environments.

---

## Reusable components

- Existing provider failure modes (already tested mocked).
- Offline career/employer handlers for graceful degradation during key BLOCKED.
- Employer web assistant page (loading/error/disclaimer already present).
- Mobile career tab (banner error, conversation list).
- Ops `/ops/ai/usage` for accounting checks.

---

## Test strategy

| Layer | Approach |
| --- | --- |
| Key rotation | Probe exposed key auth status; never print secrets; mark BLOCKED if still valid |
| API E2E | Synthetic test accounts (`.example.com`); no real PII |
| UI E2E | Browser MCP for employer web; mobile career via API contract + layout review / Expo if available |
| Eval (50+) | Deterministic fixtures + offline/live-when-available scoring rubric (not fake %) |
| Security | Pytest adversarial cases + tool auth matrix |
| Resilience | Mock 429/500/timeout/malformed; do not burn free-tier quota |
| Perf | Controlled concurrent provider calls only if rotated key present; else mock timing of app path |
| Streaming | Audit UI → document NOT REQUIRED if full-response UX |

---

## Files requiring modification / creation

**Create**
- `docs/ai/PHASE_14_IMPLEMENTATION_PLAN.md` (this file)
- `docs/ai/PHASE_14_IMPLEMENTATION_REPORT.md`
- `docs/ai/PHASE_14_REGRESSION_REPORT.md`
- `docs/ai/AI_USER_ACCEPTANCE_TESTS.md`
- `docs/ai/AI_EVALUATION_RESULTS.md`
- `docs/ai/AI_SECURITY_TEST_RESULTS.md`
- `docs/ai/AI_STREAMING_DECISION.md`
- `services/api/tests/fixtures/phase14_eval_cases.json`
- `services/api/tests/test_phase14_hardening.py`
- `services/api/scripts/phase14_eval_runner.py` (optional scoring)
- `services/api/scripts/phase14_perf_bench.py`

**Modify (minimal)**
- Org usage limit enforcement if missing and in-scope
- UI polish only if E2E finds broken loading/error/empty/retry
- `.env.docker`: clear exposed key value pending rotation (gitignored)

**Do not modify**
- match-1.0 engine
- AI gateway architecture rewrite
- Unrelated marketplace/auth flows

---

## Phase 1 gate

| Check | Result (audit time) |
| --- | --- |
| `.env.docker` gitignored | Yes |
| Exposed key in git history (sampled) | 0 matches |
| Exposed key still authenticates | **YES → rotation NOT verified** |
| New key configured | **NO** |
| Verdict | **BLOCKED BY EXTERNAL DEPENDENCY** |

Proceed with mocked/API verification and document live-UI items as blocked until a rotated key is configured server-side (never paste keys into chat).
