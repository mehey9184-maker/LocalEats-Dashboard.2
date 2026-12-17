# L4-PG2 disposable parity / capacity rehearsal — 2026-12-17

Status: **PENDING CI; NO-GO**. Base: PG1 draft #294 (`72f87d81a6d136e701271394e9c6299fb249b58b`), PG1 run 50144232635. Scope: 10–20 shops / 225+ foreground customers; R0; public pickup orders remain disabled.

- PG1 SELECT-only metadata found staging base shops has canonical double-precision latitude/longitude only, while availability view exposes aliases. The archived foundation requires all four columns. New reduced stage-shaped fixture deliberately tests that exact preflight rejection without applying any hosted change. It cannot establish complete staging operational parity.
- R35 historical recorded-applied replay, H2D1 geography and concurrency, H5E commit/replay/payment/collection/lease fencing remain mandatory. New full synthetic custom-format dump restores into a separate no-network PostgreSQL 17 server; compare rows by digest and schema/ACL, check denial, transaction rollback, simulated hard-off and truncated archive rejection. Actual encrypted staging backup remains independently unverified; no real data or backup is accessed.
- Capacity harness reuses actual compiled routes, caps and route/quote/auth assertions from PG1. Baseline, optimistic one-request-per-cycle public catalog admission lower bound (menu work intentionally omitted), independently phased periodic arrivals, and protected-only diagnostic retain checkout quote traffic. No implemented optimization or hosted capacity proof. No combined protected response; no automatic mutation retries; do not reduce recovery frequency, bypass authentication/caps or weaken ownership.
- No original runtime/UI, hosted environment, flags, database schema or historical branch modified. No deployments, merges, changes to live orders or paid resources. CI results must be reconciled before claiming any new pass.

## First CI attempt (50146656525; head 9e6400157106d6bd4b6e2a5c64fe608a77c98179)
- API job 154633009763 passed: 257 inherited tests + 5 read-only smoke tests; actual compiled route mocked quote R25.00, zero fees, can_submit false, injected price and out-of-radius rejected, revoked before DB, strict preview denied all quote/inbox/create; zero unexpected mutations/hosted requests.
- DB job 154633010255: archive digest checks, original recorded-applied payment, geography and race, H5E replay/recovery, and stage-like missing-coordinate preflight passed. Full restore failed on missing public schema: full-database pg_dump expects the fresh empty template schema; correction preserves that schema and asserts empty tables before attempted restore. No tests removed or weakened. Final full restore still pending.
- Optimistic catalog bound and phase sensitivity: see exact aggregate record `docs/evidence/l4-pg2-50146656525-capacity.json`. Not equivalent menu contents; no runtime change.
- H2B capability run 50146656110 passed.

## Second CI attempt (50147001167; head 8c843a88f82178c6ae6eef3ddb892f86854e6415)
- Full dump restored successfully in independent network-none DB, and all-table fingerprints matched. Raw schema diff caught exactly one difference: PostgreSQL deparser flattened a redundant AND group of the existing NOT VALID payment-method constraint. No other schema difference. Introduce an exact two-string equivalence assertion for that constraint only, preserve complete schema comparison, and separately require both databases accept four valid method cases and reject six invalid shapes using the named CHECK constraint. Final rollback/fence tests still pending.

## Third CI attempt (50147323750; head 2792d6d2238e954cbad830e4016a0d389a8ac9fb)
- Raw schema comparison failed because Python text-mode normalization altered CRLF in archived function bodies only on the source comparison copy. Use bytes, not text normalization, for the exact one-constraint substitution. All function bodies otherwise must match byte-for-byte; no further comparison exemptions.
