# Employer board registry (from career-ops)

`boards.ndjson.gz` is the employer registry from career-ops:
https://github.com/career-ops-hq/career-ops, folder `employers/boards/`,
commit `6dbc19c4464dbbd53326deda877342c9899c241d` (2026-12-06).

- **Licence:** CC BY 4.0. The full text is in `LICENSE`, copied from `employers/LICENSE`.
- **Licensor:** Santiago Fernández de Valderrama.
- **Third-party lists inside the registry:** some board addresses came from other open lists. Their required notices are in `THIRD_PARTY_NOTICES.md`, copied unchanged.

## Changes we made (CC BY 4.0 §3(a)(1)(B))

- Dropped rows marked `retired: true`.
- Joined every `boards/<ats>/<initial>.ndjson` file into one gzipped NDJSON file.
- Sorted rows by ats, then board (case ignored), then region.
- Kept every field unchanged.

48,768 rows.

## Use

```bash
cd services/ingestion && PYTHONPATH=../api uv run python -m hireasian_ingestion import-registry            # import only
cd services/ingestion && PYTHONPATH=../api uv run python -m hireasian_ingestion import-registry --activate # also schedule boards we have an adapter for
```

The import adds each row as a `CompanyBoard` with `discovery_source = career-ops-registry`.
Each row's `source` and `contribution` are kept in `metadata_json` so it can still be traced back for credit.
Boards that already exist are left unchanged.
