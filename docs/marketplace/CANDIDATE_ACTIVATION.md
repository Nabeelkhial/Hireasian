# Candidate activation

Date: 2026-12-02  
Implementation: `services/api/app/modules/marketplace/activation.py::candidate_activation`  
API: **`GET /api/v1/marketplace/me/activation`**

Auth: candidate JWT (`get_current_candidate`).

## Purpose

Structured checklist for onboarding quality — **guidance only**, not a gamified funnel. No hire probability or match score as “chance of getting hired.”

## Response shape

```json
{
  "data": {
    "completeness_score": 0,
    "onboarding_completed": false,
    "profile_completed": false,
    "discoverable_to_employers": false,
    "discoverability_optional": true,
    "steps": [ ... ],
    "resume_quality": { ... }
  }
}
```

## Steps (in order)

| `id` | Required? | Done when |
| --- | --- | --- |
| `account` | yes | always true once authenticated |
| `resume` | yes | `candidate_has_ready_resume(candidate)` — confirmed experience + skills |
| `skills` | yes | ≥ 3 skills from intelligence profile |
| `preferences` | yes | profile has locations, work modes, or roles |
| `roles` | no | ≥ 1 target role extracted |
| `discoverability` | **no** | `discoverable_to_employers`; `pressure: false` |

### Discoverability

- **`discoverability_optional`: true** — candidates can browse sourced jobs and apply without opting in.
- Step guidance when off: *"Optional. You can browse and apply without enabling discoverability."*
- When on: employers may see anonymized talent card (employer talent APIs).
- **Baseline:** 0/20 discoverable in Compose — opt-in default is correct.

Enabling discoverability emits `discoverability_enabled` (separate privacy endpoint in employer API module).

## Completion flags

| Flag | Definition |
| --- | --- |
| `onboarding_completed` | All **required** steps done |
| `profile_completed` | Resume ready AND ≥3 skills AND preferences set |

When `GET /me/activation` finds thresholds met, the API **idempotently** emits `onboarding_completed` and/or `profile_completed` marketplace events (keys `onboarding_completed:{id}`, `profile_completed:{id}`) and commits.

**Note:** Pre-activation traffic does not retroactively emit these events.

## Resume quality block

| Field | Meaning |
| --- | --- |
| `status` | `candidate.resume_status` |
| `skills_extracted` | count from intelligence |
| `roles_extracted` | count from intelligence |
| `note` | Based on **confirmed facts only** — not a hire chance |

Intelligence source: `build_candidate_intelligence(profile, resume_facts, resume_document, resume_status)`.

## Compose baseline context

| Metric | Value |
| --- | --- |
| Registered candidates | ~20 (all test emails) |
| `resume_status=ready` | 13 (heuristic in audit) |
| Discoverable | **0** |

Activation endpoints work with empty funnels; they do not inflate counts.

## Related docs

- Event taxonomy: `discoverability_enabled`, `profile_completed`, `onboarding_completed`
- Funnel analytics: profile/onboarding stages
- `docs/marketplace/PHASE_10_BASELINE_AUDIT.md`