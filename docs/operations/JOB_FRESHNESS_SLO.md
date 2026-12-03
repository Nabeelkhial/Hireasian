# Job freshness & duplicate SLOs (definitions)

Lab-defined targets — measure against live ingestion once boards are staffed.

| Metric | Target | Measurement |
| --- | --- | --- |
| Active job max age since `fetched_at` | ≤ 48h for priority boards | SQL / Typesense filter |
| Ingestion sync success rate | ≥ 95% / day per board | `ingestion_sync_runs` |
| Duplicate suppress rate | Fingerprint / content_hash collisions logged | ingestion dedupe module |
| Time to first index after fetch | ≤ 15m (lab) | outbox / Typesense upsert lag |

**Honesty:** Corridor liquidity (PK/GCC/etc.) is a **supply** problem, not a product geo lock. Global discovery remains the product default.

**Status:** Definitions only — production measurement needs scheduled ingestion + dashboards.
