# HireAsian test personas

Five candidate personas with CVs for manual QA and API smoke tests.

| ID | Name | Lives in | Target | Path |
| --- | --- | --- | --- | --- |
| `mei-lin-tan` | Mei-Lin Tan | Singapore | Senior PM, Payments | Upload resume |
| `arjun-patel` | Arjun Patel | India | Backend eng → Singapore | Upload resume |
| `yuki-nakamura` | Yuki Nakamura | Japan | Product designer, remote Asia | Upload resume |
| `aisha-rahman` | Aisha Rahman | UAE (Pakistani) | Growth marketing | Upload resume |
| `sofia-reyes` | Sofía Reyes | Philippines | New grad PM / ops | Manual (no resume yet) |

Each folder has:

- `persona.json` — onboarding answers + device id for API tests
- `cv.md` — résumé content (facts only; no invented employer outcomes beyond what’s listed)

Run the smoke harness:

```bash
cd services/api
DATABASE_URL='sqlite+pysqlite:///./hireasian.db' \
  .venv/bin/python ../../scripts/persona_smoke.py
```
