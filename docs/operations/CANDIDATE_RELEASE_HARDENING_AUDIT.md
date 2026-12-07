# Candidate Release Hardening Audit

**Mode:** Read-only (Phase 1)  
**Date:** 2026-12-04  
**HEAD:** `0ed8cbe033576fbf3c81785471d82c4232dff455` (`feat: candidate polish, platform surface, and design loop landings`)  
**Branch:** `main`  
**Scope:** Candidate experience only — no employer product changes, no production deploy.

Prior gates referenced: Sprint 2 reports under `docs/operations/` (`RESUME_PARSER_GENERALIZATION_REPORT.md`, `RESUME_INTELLIGENCE_QUALITY_REPORT.md`, `TAILORING_REGRESSION_REPORT.md`, `MATCHING_RELIABILITY_REPORT.md`, `CANDIDATE_RELEASE_READINESS_REPORT.md`) and `flow-screenshots/2026-12-03-nabeel-e2e/AFTER_FIX_REPORT.md`.

---

## Working-tree state

| Item | Status |
| --- | --- |
| Branch | `main` @ `0ed8cbe` |
| Dirty tree | **Yes** — large uncommitted candidate polish + API parser/mute/entrypoint changes from prior sprints |
| Git remotes | **None configured** (`git remote -v` empty) |
| Classification | **PARTIAL** — code exists locally; not push/CI-verified from this machine |

**Reproduce:**

```bash
cd /Users/nabeelkhayal/HireAsian
git status -sb
git rev-parse HEAD
git remote -v
git log -5 --oneline
```

---

## Audit matrix

| # | Area | Verdict | Severity if not PASS |
| --- | ---: | --- | --- |
| 1 | Git branch / HEAD / tree | **PARTIAL** | P2 |
| 2 | Maestro / native smoke runbook | **PARTIAL** | P0 (device gate) |
| 3 | iOS / Android build config | **FAIL** | P0 |
| 4 | Candidate routes & journeys | **PASS** (inventory) / **PARTIAL** (device UI) | P1 |
| 5 | Accessibility & reduced motion | **PARTIAL** | P1 |
| 6 | Dark-mode coverage | **PARTIAL** | P1 |
| 7 | StoreKit / Play Billing | **FAIL** (not wired; honesty **PASS**) | P0 for store release |
| 8 | APNs / FCM | **FAIL** (not wired; honesty **PASS**) | P0 for store release |
| 9 | OAuth / auth production | **FAIL** | P0 for store release |
| 10 | CI / remote execution | **PARTIAL** | P1 |
| 11 | Parser fixtures (binary DOCX / multi-page PDF) | **FAIL** at audit → **addressed in Phase 2** | P1 |
| 12 | Job skill provenance / title backfill | **PARTIAL** at audit → **hardened in Phase 2** | P1 |

---

## 1. Git branch, HEAD, working tree — PARTIAL

**Evidence**

- HEAD `0ed8cbe`; branch `main`.
- Dozens of modified tracked files under `apps/mobile/**`, `services/api/**`, `docs/**`.
- Untracked: Maestro flows, auth screens, suggestion mute module, generalization fixtures, Sprint 2 reports, quality-sprint-2 evidence.
- No remotes → cannot claim remote CI green from this clone.

**Commands:** see Working-tree state above.

---

## 2. Maestro / native smoke — PARTIAL

**Evidence (present)**

| Path | Role |
| --- | --- |
| `docs/operations/NATIVE_SMOKE_RUNBOOK.md` | Prerequisites, flow index, billing/push honesty |
| `docs/operations/CANDIDATE_DEVICE_SMOKE_REPORT.md` | Explicitly: Maestro / Simulator **Not executed** |
| `apps/mobile/.maestro/config.yaml` | `APP_ID=host.exp.Exponent`, `API_URL=http://127.0.0.1:8000` |
| `apps/mobile/.maestro/01-welcome-onboarding.yaml` | Welcome → onboarding |
| `apps/mobile/.maestro/02-discover-swipe-save.yaml` | Discover → Saved |
| `apps/mobile/.maestro/03-match-tailor-apply.yaml` | Job → tailor → paywall honesty |
| `apps/mobile/.maestro/04-dark-mode-edge.yaml` | Dark mode edge |

**Blockers on this machine (2026-12-04)**

| Check | Result |
| --- | --- |
| `maestro -v` | **not found** |
| Xcode / `simctl` | **unavailable** (`unable to find utility "simctl"`; no `/Applications/Xcode*.app`) |
| `adb` | **not found** |
| Prior device report | **Not executed** |

**Reproduce smoke (when env exists):**

```bash
# prerequisites
maestro -v
xcrun simctl list devices available   # iOS
adb devices                           # Android

cd apps/mobile && pnpm start          # Metro / Expo Go
# API at 127.0.0.1:8000
maestro test -e APP_ID=host.exp.Exponent .maestro/
```

**Verdict:** Runbook + YAML **PASS** as artifacts; execution **NOT TESTED** → overall **PARTIAL**. Do not claim device verification.

---

## 3. iOS / Android build & test configuration — FAIL

**Evidence**

| Item | Path / finding |
| --- | --- |
| Expo config | `apps/mobile/app.json` — slug `mobile`, `userInterfaceStyle: automatic`, **no** `ios.bundleIdentifier`, **no** `android.package`, **no** EAS project |
| `eas.json` | **Absent** |
| Native projects | No `apps/mobile/ios` / `apps/mobile/android` checked-in trees |
| Scripts | `apps/mobile/package.json`: `start`, `ios`, `android`, `web`, `lint`, `typecheck`, `test` |
| Expo | `~58.1.0` |
| Unit CI | `.github/workflows/ci.yml` job `mobile`: `pnpm typecheck` + `pnpm test` only |

**Reproduce:**

```bash
ls apps/mobile/app.json apps/mobile/eas.json
ls apps/mobile/ios apps/mobile/android
cat apps/mobile/package.json | python3 -c "import json,sys; print(json.load(sys.stdin)['scripts'])"
```

**Verdict:** **FAIL** for store-ready native builds. Lab Expo Go / web only.

---

## 4. Candidate routes & critical journeys — PASS (inventory) / PARTIAL (E2E UI)

**Route inventory (PASS)**

- Source of truth: `apps/mobile/lib/navigation/mobile-routes.ts` (`CANDIDATE_MOBILE_ROUTES`, 49 route screens under `apps/mobile/app/**/*.tsx`).
- Forbidden employer prefixes guarded; test: `apps/mobile/lib/navigation/mobile-routes.test.ts`.
- Employer on mobile → `employer-web` only.

**Critical journeys (evidence)**

| Journey | Lab evidence | Device |
| --- | --- | --- |
| Registration / login | API + SignInForm | NOT TESTED |
| Onboarding | Maestro YAML + validation tests | NOT TESTED |
| Resume management / RI | Sprint 2 live JSON + pytest | NOT TESTED (native) |
| Discover / Saved / Job detail | Nabeel AFTER_FIX web + API | NOT TESTED (native) |
| Tailoring / Apply prep / Preview | Sprint 2 + Nabeel | NOT TESTED (native) |
| Profile / Entitlements | honesty tests + 402 apply | NOT TESTED (native) |
| Assisted apply consent | preserved in product rules | NOT TESTED (native) |

**Verdict:** Inventory **PASS**; full candidate journey on device **PARTIAL / NOT TESTED**.

---

## 5. Accessibility & reduced motion — PARTIAL

**Evidence (code)**

- Widespread `accessibilityRole` / `accessibilityLabel` on Discover, Saved, Applications, ScoreRing, auth.
- `apps/mobile/lib/motion/useReducedMotion.ts` used by `SwipeDeck`, Saved animations, `ScoreRing`.
- Prior fix: ScoreRing `transform-origin` a11y leak removed (`AFTER_FIX_REPORT.md`).
- Design rule: 44px targets, real `<button>`/`Pressable`, no text &lt; 12px.

**Gaps**

- No VoiceOver / TalkBack session recorded.
- Maestro a11y not executed (CLI missing).
- Reduced-motion **device** toggle not verified this pass.

**Reproduce (unit only):**

```bash
cd apps/mobile && pnpm test
# Manual: Settings → Accessibility → Reduce Motion, then Discover swipe
```

**Verdict:** **PARTIAL**.

---

## 6. Dark-mode coverage — PARTIAL

**Evidence**

- `app.json` `userInterfaceStyle: automatic`.
- Theme audit Vitest: `apps/mobile/lib/theme/themeAudit.test.ts` — forbids `#fff/#ffffff/#f8fafc` in route screens; requires `useThemeColors` / `useThemedStyles`.
- Route-level light hex: only `apps/mobile/app/+html.tsx` (`background-color: #fff`) — web HTML shell; excluded from audit filter pattern for `+html`? Audit filters `+html.tsx` out of theme requirement — residual web splash risk.
- Screenshots: `docs/operations/flow-screenshots/2026-12-03-dark-edge/`, `2026-12-03-populated-dark/`.
- Maestro `04-dark-mode-edge.yaml` exists but **not run**.

**Verdict:** **PARTIAL** — themed routes audited statically; edge/component dark + device **NOT TESTED**.

---

## 7. StoreKit / Play Billing — FAIL (integration) / PASS (honesty)

**Evidence**

| Integration | Status |
| --- | --- |
| RevenueCat / StoreKit / Play Billing packages | **Not in** `package.json` dependencies |
| `EXPO_PUBLIC_STORE_BILLING` | Opt-in flag only (`lib/billing/honesty.ts`) |
| QA entitlements | `allowQaEntitlements()` → **false** when `!__DEV__` |
| Paywall copy | Lab Activate vs Continue browsing vs store CTA |
| Runbook | `docs/operations/BILLING_AND_PUSH_ACTIVATION.md` |
| Tests | `apps/mobile/lib/billing/honesty.test.ts` |

**Reproduce:**

```bash
cd apps/mobile && pnpm test -- lib/billing/honesty.test.ts
grep -n "purchasesAvailable\|allowQaEntitlements\|STORE_BILLING" apps/mobile/lib/billing/honesty.ts
```

**Verdict:** Live IAP **FAIL**. Honesty guards **PASS**. Per sprint: do **not** introduce production billing without approval.

---

## 8. APNs / FCM — FAIL (delivery) / PASS (honesty)

**Evidence**

| Item | Status |
| --- | --- |
| `expo-notifications` | **Not installed** |
| Mobile honesty | `remotePushAvailable(): false`; prefs copy “rolling out” (`lib/notifications/permissionHonesty.ts`) |
| API | `POST /api/v1/notifications/push-token` stores token; delivery **blocked** (`modules/notifications/push_tokens.py`) |
| Health | notes APNs/FCM not connected |
| Tests | `permissionHonesty.test.ts`, `services/api/tests/test_push_token.py` |

**Verdict:** Delivery **FAIL**. Product honesty **PASS**.

---

## 9. OAuth / authentication production readiness — FAIL

**Evidence**

- Sign-in UI: `apps/mobile/components/auth/SignInForm.tsx` — copy: “Google and Apple Sign In are not connected in this build.”
- Welcome: matching oauth note.
- Email/password + forgot/reset routes exist (`sign-in`, `forgot-password`, `reset-password`).
- Dev password guard: `lib/auth/devPasswordGuard.ts` blocks `hireasian-dev-pass` in release builds.
- Password policy tests present; production IdP / OAuth **not wired**.
- Prior readiness: “Auth production-grade: **No**”.

**Verdict:** **FAIL** for production auth; lab email/password **PARTIAL**.

---

## 10. CI configuration & remote execution — PARTIAL

**Evidence**

Workflow: `.github/workflows/ci.yml`

| Job | What it runs |
| --- | --- |
| `api` | `uv sync` + full `pytest` (rate limit disabled in CI) |
| `config-lint` | production secret rejection |
| `ingestion` | pytest |
| `mobile` | typecheck + unit tests |
| `web` | `tsc --noEmit` |
| `dependency-audit` | `continue-on-error: true` |

**Gaps**

- No Maestro / Simulator / Detox job.
- No EAS build job.
- This clone has **no git remote** → `gh run list` fails (`no git remotes found`).
- CI green on GitHub **NOT TESTED** from this environment.

**Reproduce:**

```bash
# Local proxies for CI jobs
cd services/api && uv run pytest -q --tb=short
cd apps/mobile && pnpm typecheck && pnpm test
```

**Verdict:** Config **PASS**; remote execution evidence **NOT TESTED** → **PARTIAL**.

---

## 11. Parser fixture coverage — FAIL (binaries) / PASS (text corpus)

**Evidence**

Corpus: `services/api/tests/fixtures/resume_parse/generalization/` — 11 text/md cases + `gold.json`.  
Eval: `scripts/resume_parser_generalization_eval.py` — Sprint 2 **11/11**.  
Report: `RESUME_PARSER_GENERALIZATION_REPORT.md` explicitly: true binary DOCX not in corpus; two-column PDFs text-order only.

| Desired fixture | Present? |
| --- | --- |
| Graduate / senior / technical / concurrent / unusual sections | **Yes** (text) |
| Two-column markers | **Yes** (text) |
| DOCX-like paragraphs | **Yes** (`09_docx_plain_paragraphs.txt`) |
| Real `.docx` binary | **No** (`rglob('*.docx')` → empty) |
| Multi-page `.pdf` binary | **No** (`rglob('*.pdf')` → empty) |

Libraries available in API venv: `pypdf`, `python-docx` (can generate fixtures in Phase 2).

**Verdict:** Text generalization **PASS**; binary regression fixtures **FAIL**.

---

## 12. Job skill extraction provenance & title backfill — PARTIAL

**Evidence**

- Match engine prefers structured `job.skills` (`modules/matching/engine.py`); soft keyword fallback when empty.
- Seed upsert + **title-based backfill** in `services/api/docker/entrypoint.sh` (lines ~156–161):

```python
# Backfill structured skills on any active job still missing them (by title).
by_title = {...}
for job in session.scalars(select(Job).where(Job.is_active.is_(True))).all():
    if not (isinstance(job.skills, list) and job.skills) and job.title in by_title:
        job.skills = by_title[job.title]
```

- `Job` model has `location_provenance` but **no** `skills_source` / skills provenance column.
- Sprint 2 live evidence showed pre-backfill keyword path vs post-backfill structured overlap (`quality-sprint-2/sprint2_live.json`).
- Risk: title-matched skills can be treated as job requirements without JD extraction provenance — unsupported assumption if applied beyond curated seed titles.

**Verdict:** Seed skills for known E2E jobs **PASS** as lab fixtures. Provenance tracking **FAIL**. Title backfill scope **PARTIAL** (bounded to known titles today, but unlabeled).

---

## muted_items / analyze regression gap (feeds Phase 2)

| Surface | muted in public payload? | Dedicated analyze-response test? |
| --- | --- | --- |
| RI v2 GET / POST analyze via `_ri_public` → `snapshot_public` | **Yes** (`muted_items`) | Mute tested on GET after mute (`test_suggestion_mute_diff.py`); **no** explicit `POST .../analyze` assert |
| JSRI | `improvement_muted_ids` / per-item `muted` | Mute decision tests; not analyze re-fetch shape for RI `muted_items` |
| Tailoring | `muted_suggestions` | Covered in mute/diff tests |

Phase 2 should add analyze-path assertions without rewriting mute storage.

---

## P0 / P1 candidates for Phase 2 (bounded)

| ID | Severity | Item | In scope for this sprint? |
| --- | --- | --- | --- |
| H1 | P1 | Add real `.docx` + multi-page `.pdf` parser fixtures + eval/tests | **Yes** |
| H2 | P1 | Regression: `muted_items` present & stable on RI **analyze** response | **Yes** |
| H3 | P1 | Skill provenance: stop silent title-only skill invention; label seed skills | **Yes** (entrypoint + docs/tests; no Match weight change) |
| H4 | P1 | Fix any reproducible candidate UI a11y/dark defects found during audit/static checks | **Yes** if concrete |
| H5 | P0 | Device/Simulator Maestro execution | **No claim** — env unavailable; document blocker |
| H6 | P0 | Store IAP / APNs / OAuth production wiring | **No** — requires explicit approval |
| H7 | P0 | Native bundle IDs / EAS | Out of sprint unless trivial config — prefer document |

**Preserved (do not change)**

- Match-1.0 weights (`W["required_skills"]=0.28`, `MATCH_ALGORITHM_VERSION`).
- Assisted-apply consent / human submission.
- Resume fact confirmation / evidence integrity.
- No parser rewrite; no employer work; no production deploy.

---

## Environment blockers (this host)

1. Maestro CLI missing.  
2. Xcode / iOS Simulator missing.  
3. Android SDK / adb missing.  
4. No git remote → no GitHub Actions status pull.  
5. Store / push / OAuth credentials not configured (expected).

---

## Phase 1 exit

Audit complete. Proceed to Phase 2 **only** for H1–H4 bounded items above.  
**Do not** claim INTERNAL BETA device readiness or production candidate until Phase 3 report with honest recommendation.
