# Active pickup completeness — disposable PostgreSQL rehearsal

The authenticated active pickup route reads a narrow projection with an exact count and a 101-row sentinel. It fails closed above the 100-row safety bound or on any count/data mismatch, rather than treating a truncated list as complete. The existing global `configureApiCacheSafety` middleware sets `Cache-Control: no-store` for every `/api/v1` response including errors; the isolated route test checks the response header.

The optional supporting index remains **draft only** at `supabase/drafts/20261225210000_customer_active_pickup_index.sql`. No hosted query, migration or order write was performed. Before real release, inspect the deployed schema/index definitions and repeat the actual PostgREST query plan on approved isolated staging. `CREATE INDEX CONCURRENTLY` must run separately outside a transaction after approval.

## Local query-plan evidence

Embedded PostgreSQL **17.12**, synthetic `orders` table of 100,003 records: 100,000 archived collection rows belonging to a fixture user, one older active collection, one active collection belonging to another fixture user, and one active delivery. The synthetic predicate exactly matched the API's fixed active-status filter. The selected result and count each correctly reported only the older owned collection. `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` before and after the local draft index:

| Operation | Before | After | Shared buffer hits before → after | Sample executor time before → after |
|---|---|---|---|---|
| Select ordered result, limit 101 | Sequential scan + sort | Index scan | 1,428 → 2 | 16.308ms → 0.009ms |
| Exact count of filtered rows | Sequential scan + aggregate | Index-only scan + aggregate | 1,428 → 2 | 15.299ms → 0.010ms |

These are one local illustrative sample on a known synthetic schema, not a hosted latency or capacity promise. No database engine dependency was added to either app.
