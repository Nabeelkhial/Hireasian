# Data export & deletion ops path

**Lab verification:** 2026-12-03

## Candidate

| Action | API | Notes |
| --- | --- | --- |
| Export | `GET /api/v1/auth/me/export` | Bearer required; returns candidate profile payload |
| Soft-delete | `POST /api/v1/auth/me/delete` body `{"confirm":"DELETE"}` | Sets `deleted_at` / purge window; login cancels pending delete |
| Resume clear | `DELETE /api/v1/resumes/me` | File + facts only |

**Automated evidence:** `services/api/tests/test_finish_gaps.py::test_soft_delete_and_export`

## Employer / organization

| Action | API | Notes |
| --- | --- | --- |
| Deletion request queue | `GET /api/v1/ops/organizations/deletion-requests` | Ops token |
| Assign / decide | `POST …/assign`, `POST …/decide` | **Does not hard-delete** — retention follow-up only |

## Ops checklist

1. Authenticate candidate → export → confirm email present.
2. Soft-delete → login blocked or cancelled per product rules → purge job after window.
3. Org deletion: approve in ops console → schedule offline purge (not auto).

**Status:** Lab paths **implemented and tested**. Public privacy request SLA still needs counsel + on-call owner.
