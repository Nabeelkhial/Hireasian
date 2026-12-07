# Candidate release readiness report

**Date:** 2026-12-03 (updated — Quality Sprint 2)  
**Product priority:** Candidate-first completion (employer development paused pending approval).  
**Decision:** **Not ready for production App Store / Play release.**  
**Lab / internal beta:** **Yes**, with documented limitations.

Related Sprint 2 reports:

- `RESUME_PARSER_GENERALIZATION_REPORT.md`
- `RESUME_INTELLIGENCE_QUALITY_REPORT.md`
- `TAILORING_REGRESSION_REPORT.md`
- `MATCHING_RELIABILITY_REPORT.md`
- Prior Nabeel remediation: `flow-screenshots/2026-12-03-nabeel-e2e/AFTER_FIX_REPORT.md`

---

## Readiness scorecard

| Gate | Ready? | Notes |
| --- | --- | --- |
| Core discover → swipe → save | **Yes (beta)** | Web regression + API; Saved rows fixed on web |
| Assisted apply integrity | **Yes (beta)** | Human confirm; 402 when unsubscribed (honest) |
| Resume parser generalization | **Yes (lab)** | 11/11 corpus; true DOCX binary still thin |
| Resume + RI | **Yes (lab)** | Confirm/mute/reject verified; quality evidence-gated |
| Tailoring honesty | **Yes (lab)** | Multi-job; request_input; no invented metrics |
| Match-1.0 reliability | **Yes (lab)** | Frozen weights; structured skills on seed jobs |
| Auth production-grade | **No** | Dev/lab passwords; OAuth not connected |
| Store billing / IAP | **No** | Lab only; `"Price from App Store"` honesty intact |
| Push notifications | **No** | Prefs only; delivery unverified |
| Accessibility | **Partial** | Roles present; real VoiceOver/TalkBack not run |
| Dark-mode complete | **Partial** | Primary flows dark; residual gaps possible |
| Device / Simulator smoke | **No** | Maestro runbook exists; **not executed** this sprint |
| Remote / CI push hygiene | **No** | Treat as local evidence pack |
| Employer regression | **N/A hold** | Untouched |

---

## Phase 5 — Candidate mobile regression (this sprint)

| Area | Result |
| --- | --- |
| Registration / login / bad password 401 | Pass (API) |
| Resume upload + facts confirm → ready | Pass |
| Resume Intelligence analyze/quality | Pass |
| Discover feed | Pass (API + prior web) |
| Saved list | Pass (API; web rows fixed in Nabeel sprint) |
| Job detail match | Pass |
| Tailoring drafts | Pass |
| Application create | **402** without plus — expected meter |
| Entitlements price string | Pass (`Price from App Store`) |
| Onboarding UI / Welcome | Not re-walked in UI this sprint |
| Application preview UI | Not re-captured this sprint |
| Profile UI | Not re-captured this sprint |

---

## Phase 6 — Remaining blockers (do not deploy)

### Device testing
- No iOS Simulator / Android Emulator / physical device evidence in Sprint 2.
- Follow `NATIVE_SMOKE_RUNBOOK.md` + `CANDIDATE_DEVICE_SMOKE_REPORT.md` next.

### StoreKit / IAP
- Production StoreKit/Play Billing not wired for release.
- Keep lab entitlements out of App Store builds (`allowQaEntitlements` false when `!__DEV__`).

### Push infrastructure
- Permission / prefs UI only; APNs/FCM delivery not proven.

### Accessibility
- Semantic buttons/labels largely present; full a11y audit + reduced-motion device check outstanding.
- Prior `transform-origin` a11y leak fixed on ScoreRing.

### Dark-mode gaps
- Primary candidate tabs verified dark in Nabeel E2E; residual StyleSheet light tokens may remain on edge routes.

### Operational blockers
- No production deploy attempted (per sprint bound).
- Rate limits re-enabled and verified (0×429 on tab-switch storm after gate memoization).
- Local web API default is `http://127.0.0.1:8000` to avoid `localhost`/`::1` mismatch.

---

## Safe to claim now

- Internal/lab candidate beta with honest billing/push limitations.
- Parser generalization corpus green; Nabeel remediation retained.
- Match-1.0 structured skill explanations on seeded jobs.

## Not safe to claim

- Production App Store / Play release.
- Production subscriptions or push delivery.
- Full device-verified mobile release.
- Employer product completeness.

---

## Approval gate

**Stop for human review.** Do not deploy to production. Do not start employer development until this readiness package is explicitly approved.
