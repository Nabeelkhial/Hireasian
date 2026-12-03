# HireAsian vs Rezi-Level Benchmark

**Audit date:** 2026-12-02  
**Note:** Rezi is used as a **quality bar** (AI-native resume + job-search/application polish), not as a feature-clone checklist. HireAsian’s differentiator is marketplace + employer ATS + corridor hiring — that should remain, while candidate polish rises.

## Capability comparison (honest)

| Area | Rezi-level expectation | HireAsian today | Gap severity |
| --- | --- | --- | --- |
| Resume builder / parse | Polished multi-format, ATS scoring, iterative rewrite | PDF/DOCX/MD parse, templates, facts, heuristic ATS notes, PDF export | P2 |
| Job-specific resume | Strong truthful rewrite UX | Tailor package + confirmed facts; AI optional/deferred | P2 |
| Job search UX | Fast filters, saved searches, alerts | Discover swipe + search filters API; limited filter UI polish | P2 |
| One-action apply | Clear automated or highly assisted submit | Assisted WebView solid; autonomous API for in-platform only; no mobile consent UX | P1 |
| Application tracker | Crystal status + reminders | Honest statuses; unconfirmed nudge under-built | P2 |
| AI coach | Always-on, high trust | Career assistant exists; live LLM blocked; refuses auto-apply lies | P2 |
| Payments | Store/billing grade | QA entitlements only | P1 |
| Trust & ops | CI, monitoring, deliverability | No CI; Resend partial; monitoring thin | P1 |
| Marketplace liquidity | Dense relevant jobs | 1.6k jobs but US-heavy; PK/GCC thin; 1 employer job | P0/P1 product |
| Employer ATS | N/A for pure Rezi | HireAsian ahead conceptually — underused | Opportunity |

## What HireAsian already does better / differently

- Two-sided employer ATS + verification ops (Rezi is candidate-centric).
- Explicit anti-fabrication / anti-fake-Applied ethics in code and design rules.
- Transparent match explanations (match-1.0) rather than opaque “% hire”.
- Multi-source job ingestion pipeline with board registry and sync runs.

## What feels unfinished vs mature consumer SaaS

- Invisible Phase 21 autonomous features on mobile.
- Settings toggles that don’t persist.
- Export “later build” alerts.
- Paywall copy without real IAP.
- Docs/README contradicting shipped employer portal.
- Zero web automated tests; no CI badge culture.
- Corridor promise vs measured 3 PK / 0 SA / 0 QA jobs.

## Benchmark conclusion

HireAsian is a **credible early platform** (~5.5/10 maturity) with strong honesty architecture. It is **not** yet Rezi-level in candidate polish, AI presence, or automated application completeness. Closing the gap is mostly **product completion + supply + UX**, not greenfield rewrite.
