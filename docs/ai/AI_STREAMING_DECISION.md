# Streaming decision (Phase 14)

## Audit

| Surface | Behavior today |
| --- | --- |
| Employer web `/employer/assistant` | Full-response: button → “Running…” / “Assistant is thinking…” → render complete `answer` |
| Candidate mobile `career.tsx` | Full-response: `busy` spinner → append assistant bubble with complete text |
| API | `POST /assistant/chat` and employer assistant return JSON bodies (non-SSE) |
| Provider module | OpenAI-compatible non-streaming `chat/completions` |

Neither UI consumes token streams, partial deltas, or EventSource/SSE.

## Decision

**Streaming is NOT REQUIRED** for the current product surfaces.

## Rationale

1. UX already communicates progress via loading states (verified on employer UI).
2. Adding SSE/WebSocket would expand attack surface (auth on long-lived connections, partial output sanitization) without a product requirement.
3. Phase 13 explicitly left streaming unimplemented; Phase 14 confirms UI does not need it.
4. Avoid unnecessary complexity while key rotation remains BLOCKED for live Qwen UX.

## If streaming becomes required later

Implement through the existing gateway only: authenticated SSE, disconnect/cancel, token budgets, no credential exposure, tests for interruption — do not bypass service-layer auth.
