# Candidate Release Hardening Report

**Date:** 2026-12-04  
**Mode:** Audit first, then bounded implementation  
**HEAD (start):** `0ed8cbe` on `main` (dirty local tree; no git remote)  
**Audit:** `docs/operations/CANDIDATE_RELEASE_HARDENING_AUDIT.md`  
**Evidence:** `docs/operations/quality-sprint-hardening/evidence.json`  
**Production deploy:** **No**  
**Merge / push:** **Not performed** (requires approval)

---

## Release recommendation

### **INTERNAL BETA** (lab / TestFlight-not-yet)

Not **CLOSED BETA** (no device/Simulator evidence).  
Not **PRODUCTION CANDIDATE** (IAP, push, OAuth, native bundle IDs, remotes/CI verification missing).  
Not a regression to **NOT READY** for lab — Sprint 2 lab gates remain green and hardening fixtures/tests landed.

---

## Phase 1 — Audit summary

| # | Area | Verdict |
| --- | --- | --- |
| 1 | Git / working tree | PARTIAL (dirty; no remotes) |
| 2 | Maestro runbook | PARTIAL (YAML+docs exist; not executed) |
| 3 | iOS/Android build config | FAIL (no EAS / bundle IDs / native trees) |
| 4 | Candidate routes | PASS inventory / PARTIAL device UI |
| 5 | A11y + reduced motion | PARTIAL |
| 6 | Dark mode | PARTIAL |
| 7 | StoreKit / Play | FAIL integration / PASS honesty |
| 8 | APNs / FCM | FAIL delivery / PASS honesty |
| 9 | OAuth / prod auth | FAIL |
| 10 | CI remote | PARTIAL (workflow present; remote status NOT TESTED) |
| 11 | Binary parser fixtures | was FAIL → fixed this sprint |
| 12 | Skill provenance | was PARTIAL → hardened this sprint |

---

## Phase 2 — Bounded changes

### Done

1. **Binary fixtures**
   - `services/api/tests/fixtures/resume_parse/generalization/binaries/12_docx_priya_ops.docx`
   - `services/api/tests/fixtures/resume_parse/generalization/binaries/13_multipage_kenji_eng.pdf` (2 pages)
   - Generator: `scripts/generate_resume_binary_fixtures.py`
   - Tests: `services/api/tests/test_resume_parse_binaries.py` — **pass**

2. **`muted_items` on analyze**
   - Added `test_muted_items_persist_on_analyze_response` in `tests/test_suggestion_mute_diff.py`
   - Asserts `POST /api/v1/me/resume-intelligence/v2/analyze` keeps muted skills out of `items_needing_review` and exposes `muted_items`

3. **Job skill provenance**
   - New module `services/api/app/modules/jobs/seed_skills.py`
   - Policy: **title-only backfill forbidden**
   - Repair only for stable UUID **or** exact `(title, company_name)` seed pairs
   - Stamps `raw.skills_source = seed_curated` / “not JD-extracted”
   - `docker/entrypoint.sh` updated; removed open title-only skill invent loop
   - Tests: `tests/test_job_skill_seed_provenance.py` — **pass**

### Explicitly not done (blocked or out of scope)

| Item | Reason |
| --- | --- |
| Maestro / Simulator / device smoke | Maestro CLI, Xcode/`simctl`, `adb` **unavailable** on this host |
| Store IAP / RevenueCat | Requires explicit approval |
| APNs/FCM / `expo-notifications` | Requires explicit approval |
| OAuth (Google/Apple) | Not connected; honesty copy retained |
| EAS / bundle IDs | Store packaging out of bounded sprint |
| Match-1.0 weights | **Unchanged** (`required_skills=0.28`) |
| Parser rewrite | Not done |
| Employer work | Not started |
| Production deploy / push / merge | Not done |

### UI defects

Static theme audit already green (`themeAudit.test.ts`).  
Web `+html.tsx` already includes `prefers-color-scheme: dark` body background.  
No reproducible candidate P0/P1 UI visual defect was fixed in-app this sprint → **no before/after UI screenshots** (device capture blocked). Prior dark/edge screenshots remain under `docs/operations/flow-screenshots/`.

---

## Phase 3 — Test results

| Suite | Result |
| --- | --- |
| API hardening subset (22 tests: binaries, seed provenance, mute/diff, match freeze, TPM layout) | **22 passed** |
| Parser generalization eval (text corpus) | **11/11** |
| Mobile Vitest | **26 files / 124 tests passed** |
| Maestro `.maestro/*.yaml` | **NOT RUN** — env blocker |

Commands:

```bash
cd services/api && uv run pytest \
  tests/test_resume_parse_binaries.py \
  tests/test_job_skill_seed_provenance.py \
  tests/test_suggestion_mute_diff.py \
  tests/test_matching_eval_scale.py \
  tests/test_resume_parse_pdf_layout.py -q

python3 scripts/resume_parser_generalization_eval.py
cd apps/mobile && pnpm test
# Device (blocked here):
# maestro test -e APP_ID=host.exp.Exponent apps/mobile/.maestro/
```

---

## Remaining blockers (severity)

| Sev | Blocker | Needed for |
| --- | --- | --- |
| **P0** | No Simulator/Emulator/device + Maestro not installed | CLOSED BETA / store |
| **P0** | StoreKit / Play Billing not wired | PRODUCTION |
| **P0** | APNs/FCM + `expo-notifications` absent | PRODUCTION push |
| **P0** | OAuth / production IdP absent | PRODUCTION auth |
| **P0** | No `eas.json` / bundle identifiers / checked-in native projects | Store builds |
| **P1** | No git remote → CI badge / Actions evidence unverified from this clone | Release hygiene |
| **P1** | VoiceOver/TalkBack not executed | A11y sign-off |
| **P1** | Two-column PDF column reconstruction still text-order only | Parser production-hard |
| **P2** | Dirty uncommitted mega-diff on `main` | Reviewable release branch |

---

## Preserved product rules

- Match-1.0 weights frozen  
- Assisted-apply consent / human submission  
- Resume fact confirmation / evidence integrity  
- No fabricated resume facts, metrics, or skills  
- No automatic external application submit  
- Billing/push honesty guards intact  

---

## Stop for human review

Approve next step explicitly before:

1. Creating a release branch / commit / PR  
2. Installing Maestro + running device smoke  
3. Wiring IAP, push, or OAuth  
4. Any production deploy  

**Recommendation to ship now:** **INTERNAL BETA** only (lab API + Expo web/dev), with honesty limitations documented in `BILLING_AND_PUSH_ACTIVATION.md` and this report.
