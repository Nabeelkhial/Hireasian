# HireAsian — Final readiness report (autonomous lab loop)

**Date:** 2026-12-03  
**Program:** Continuous completion loop (local)  
**Verdict:** **NOT PRODUCTION READY** · **READY FOR CLOSED INTERNAL BETA** (Compose API + Expo web, QA entitlements, no real payments/email)

## Overall readiness score

| Dimension | Score (0–10) | Notes |
| --- | --- | --- |
| Candidate journey (lab) | 8 | Auth, resume, discover, apply, tracker |
| Employer journey (lab) | 7 | Portal + ATS surfaces; liquidity thin |
| Matching / RI | 8 | match-1.0 + RI/JSRI/CPI preserved; fairness tests |
| Application safety | 9 | Consent, Bearer autonomous, Applied integrity hardened |
| Security (lab code) | 8 | Headers, rate limits, config_lint, resume ACL, Next bump |
| Ops / prod controls | 4 | Runbooks exist; staging restore + on-call + remote CI unproven |
| Monetization | 3 | Honesty gates; store IAP external |
| Native mobile | 2 | Expo web OK; device **BLOCKED** |
| **Overall** | **6.0** | Lab-complete; commercial prod blocked externally |

## Completed this loop (high level)

- Global rate limit + security headers + request-id JSON logs + `/health/metrics`
- Applied email-confirm webhook integrity + secret rotation doc
- Paywall release-build honesty; Privacy/Terms drafts; global framing
- Dependency audit script/CI; Next.js 15.5.29 CVE bump
- Resume storage ACL harden
- Monitoring, backup, secrets, support, staging parity, migration rollback, data export/deletion docs
- Job freshness SLO definitions; on-call roster stub (pending humans)

## Outstanding (external / human)

| Item | Owner |
| --- | --- |
| Remote CI green badge on `main` | GitHub Actions / merge |
| Staging secrets in real secret manager + restore drill evidence | Ops |
| On-call names | Human approval (`ONCALL_ROSTER.md`) |
| Live ESP (Resend) + domain | Ops |
| Store IAP / RevenueCat | Mobile + store accounts |
| APNs/FCM push | Mobile ops |
| Native iOS/Android UAT | Device toolchain |
| Counsel-reviewed Privacy/ToS | Legal |
| Residual npm audit highs (e.g. nested postcss) | Eng accept/fix |
| Marketplace liquidity (real employers/jobs) | GTM / ops |

## Test evidence (recent)

- API: health/security/webhook/resume ACL/finish_gaps export — green in loop iterations
- Mobile: billing honesty vitest
- Web: `tsc --noEmit` after Next bump
- Full regression: run `./scripts/run_milestone_regression.sh` before any release candidate

## Security findings

- Closed/hardened: default webhook secrets in prod, CORS `*`, rate-limit disable, resume path traversal, request IDs
- Open: multi-replica in-process rate limits (G018); object-store IAM when leaving local disk; APM vendor

## Performance findings

- No load-test baselines recorded; methodology deferred to staging traffic

## Known limitations

- Email/push delivery blocked without providers
- Autonomous partner ATS submit externally blocked
- Paid AI deferred by founder policy where unset
- Geographic corridors are GTM priorities, **not** product restrictions

## Production deployment checklist

1. Fill `ONCALL_ROSTER.md`
2. Secrets via secret manager + `config_lint` green
3. Staging restore drill recorded (`BACKUP_RESTORE_RUNBOOK.md`)
4. Remote CI green on `main`
5. ESP + store billing + native smoke
6. Explicit human **production deploy approval**

## Explicit human approval required

- Production deploy
- Live customer charges
- Unauthorised outbound email
- Naming on-call individuals
- Enabling partner ATS credentials

---

**Loop termination reason:** Remaining work is external systems, human roster/legal approval, or remote CI evidence — not more in-repo lab churn.
