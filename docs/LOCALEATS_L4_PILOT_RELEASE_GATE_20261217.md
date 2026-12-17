# L4 Pilot Release Gate — 17 December 2026

**Decision: NO-GO for public pickup.** Scope: 10–20 approved shops and at least 200 registered customers (225-account rehearsal). This is not permission to toggle writes, restore Production, migrate a hosted database, purchase services, deploy, or merge. Original UI, runtime source and prior draft branches remain unchanged. This branch adds only evidence and isolated tests.

## Exact source and inherited evidence

- Merchant/API release branch `release/l4-r2a-reconciled-pickup-20261125` at `656bae20228f7621aa931051c58802af3e82d3cd`; Customer counterpart at `7c58a8c3c2442b5590da690ad0112b7ecf03e871`. Prior R2B.1 candidate run 45853235745 (5/5) is historical isolated evidence, not hosted acceptance; R2B.2 remained no-go. Merchant #291 and #292 remain independent UX drafts; #292 head ab8c31742363a53ab764d4ba1939f51395ae76e8 is not silently included.
- Current main at observation: Merchant 45eb99d93c60efc0bfafcaa866d7a17f829fab28; Customer 7872fc844b442219be86ffafc19092124f8e8e42.
- Historical H6B run 45535195197: 25 shops/100 foreground/20 active → 620 attempts, zero throttled; 25 shops/225 foreground/79 active → 1,224 attempts, 1,134 admitted, 90 throttled (36 Merchant, 54 Customer). H6C run 45536658346: rejected combined read, pre-verification reserve and empty-claim cache changes; no runtime capacity fix accepted. Do not substitute experimental numbers for baseline. Unchanged process-local caps 1,200 total and 600 authenticated/minute; not a distributed or guaranteed provider capacity.

## Hosted control-plane reconciliation (read-only)

Both Supabase projects report **INACTIVE**: LocalEats (Production), LocalEats-Profile-Staging (West EU Ireland). No resume, data read, SQL, migration, or permission change performed. Cannot certify current schema, ACL, backup/restore or functions. Historical R2B.1 evidence (10/17 expected objects present vs historical Production 17/17; base shops missing lat/lng; designated My-Kota absent) is not a fresh schema audit.

Last recorded Vercel Production build source commits: Customer 57c0f82608784dfdac3b0e4fca8ff491e0252561; Merchant 10556f752aa93622d5b20237ea3860ed2bd68f76; API a5168ccbbb37643a58ad4202c72b65dd43149c2e. Last recorded staging Customer 42a1d91522bd42cd07703dce7164a5bebccbd218 and API e3f18449abd5383180a065ab05cb2fd68bd9ec5c show READY build metadata; latest staging Merchant deployments canceled (latest SHA 66901eafd064e499ba712a78b715c14ed5e47f30). None establish exact paired candidate availability or current HTTP health. Prior hosting eligibility issues #221/#223 remain open pending R0 eligible path verification.

Cloudflare `localeats-api-cf1-staging` last modified November 22. Settings observed: `LOCALEATS_PREVIEW_READ_ONLY=true`; `MERCHANT_AVAILABILITY_WRITES_ENABLED=false`, `PICKUP_PAYMENT_SETTINGS_WRITES_ENABLED=false`, `PICKUP_WRITES_ENABLED=false`, `PROFILE_WRITES_ENABLED=false`. No deployment, binding or settings mutation. Strict Preview blocks quote POST, creation and notification claim GET; do not bypass to test against hosted data. Control-plane records are not proof of live API or provider isolation.

## Quote and schema reconciliation

Mounted POST /api/v1/orders/quote uses pickupPricing + SupabaseOrderRepository.findShop, reading **shops_with_availability** (id,name,is_active,effective_is_active,availability_revision,approval_status,archived_at,location,latitude,longitude,lat,lng). Separate pickupRead helper reads **base shops**; do not attribute the prior observed missing base aliases to the mounted route without view metadata. Source uses lat ?? latitude / lng ?? longitude, 4 km, server menu pricing, zero pickup fee, registered identity and independent write gate. Archived recovered creation RPC contains older location-name pilot restriction plus 4 km check; review-only geographic parity SQL is not evidence of deployed function. Exact live view/RPC, canonical coordinate aliases, names, RLS/grants and pickup pricing/creation parity need inspection before any migration or live order. No alias added, radius weakened, or historical SQL executed.

## Isolated release rehearsal

New workflow exercises exact compiled API routes and inherited full safety tests with no provider credentials, no default route, loopback-only namespace, pickup/delivery writes disabled. Fixed synthetic fixture: 100 shops, 2,500 historical orders, one R25 menu item per shop, 225 modeled accounts. Test-only auth/database stubs, no external sends. Mixed 10/20 shops, 25/50/100/200/225 foreground, ~35% active, 15s Merchant inbox, 30s shop refresh, active 30s vs idle 120s history/inbox, catalog and menu batches, 1/3 quote. Separate 225 all-active/all-menu stress; repeat historical H6B cadence; actual timed 240 requests at ~8/s. Virtual windows measure admission, not latency under real concurrent network load; paced loopback measures actual route time, not hosted SLA. Count route-specific 429, read and claim amplification, latency, CPU, RSS; any 429 on critical user journeys must remain a release risk. Test over-limit behavior with Retry-After, no hidden cap increases or automatic mutation retries, no customer info sent externally. Verify R25 price, no submit, price injection denied, radius denied, revoked auth denied before DB, missing view alias returns 503, strict Preview rejects quote/inbox/create before DB. No production lifecycle mutation is exercised; inherited synthetic regression covers contract, command, ownership, auth and resilience.

**Status: isolated rehearsal and inherited safety regression passed; workload capacity gate FAILED at upper target.** Do not convert test preparation, mocks or historical results into a claim of hosted capacity. No Production traffic.

## Required continuation before owner can consider public orders

1. Separate owner approval for staging-only R0 resume/restore preflight; preserve Production untouched. Confirm correct project, provider isolation and backup integrity; inspect exact database schema, functions, ACL/RLS, indexes and data shape read-only. If reactivation requires payment or uncertain data restoration, stop and report.
2. Prove 4 km and R25 authoritative quote/creation parity, approval/archived and closure behavior, cash vs card-machine, idempotency and stale consent, payment/collection separation on isolated fixtures. Prepare narrowly scoped draft migrations only if actual discrepancies verified; independent review and reversible rehearsal.
3. Identify R0 eligible exact-pair hosted API and frontend targets; no public ordering. Verify health, CORS, real GPS, auth, app origins, no Production provider bindings, read-only catalog and owner access; strict write flags OFF. Explicit later authorization required for isolated controlled write rehearsal.
4. Real staging workload on synthetic accounts only with bounded traffic and separate approval: 10 then 20 merchants, 225 registered accounts, representative foreground/poll/quote/checkout mix; include active order mutation/recovery after explicit isolated-write approval. Measure provider quotas, p95, error and 429 rates, DB query/connection/locks, notification claim/delivery cadence, CPU/memory, cooldown and rollback. Test phone customer FCM, Windows Merchant notification and missed push recovery. Stop on any integrity breach or saturation. No global rate-limit weakening.
5. Reconcile exact accepted UX draft separately; no cosmetic work can close these release blockers. One supervised pickup before scaling to 10–20 shops; owner retains final go/no-go and approval for any Production action.


## Accepted isolation evidence, not release acceptance

Tested head `08e463b6f1eeaa92dc7078f4c61313ab364b1e24`. [Actions 50140188177](https://github.com/mehey9184-maker/LocalEats-Dashboard.2/actions/runs/50140188177): 2/2 jobs successful; 257/257 inherited API tests + 5/5 strict Preview tests, 0 failures/skips. [Artifact 17157011008](https://github.com/mehey9184-maker/LocalEats-Dashboard.2/actions/runs/50140188177/artifacts/17157011008), SHA256 1449784ff20c59803350b6df17777cadb5a606ec565408184b272f407aca1784. Existing H2B capability isolation run 50140187792 succeeded 1/1. A permanent machine-readable summary from actual log lines is committed alongside this record.

Contract: R25 authoritative quote, no submit, client price injection rejected, outside-radius rejected, revoked auth rejected before DB, missing availability-view alias fails closed 503 with no quote, strict Preview quote/inbox/create denied before DB, zero unexpected mutations and zero hosted requests. No actual order, FCM provider send, or current hosted RPC/schema proof.

### Mixed virtual 120-second admission windows

| Shops | Foreground customers | Active | Attempts | Accepted | 429 | Merchant inbox / shop 429 | Customer history / inbox 429 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 25 | 9 | 283 | 283 | 0 | 0 / 0 | 0 / 0 |
| 10 | 50 | 18 | 445 | 445 | 0 | 0 / 0 | 0 / 0 |
| 10 | 100 | 35 | 764 | 764 | 0 | 0 / 0 | 0 / 0 |
| 10 | 200 | 70 | 1407 | 1407 | 0 | 0 / 0 | 0 / 0 |
| 10 | 225 | 79 | 1569 | 1566 | 3 | 0 / 0 | 1 / 2 |
| 20 | 25 | 9 | 403 | 403 | 0 | 0 / 0 | 0 / 0 |
| 20 | 50 | 18 | 565 | 565 | 0 | 0 / 0 | 0 / 0 |
| 20 | 100 | 35 | 884 | 884 | 0 | 0 / 0 | 0 / 0 |
| 20 | 200 | 70 | 1527 | 1524 | 3 | 1 / 0 | 1 / 1 |
| 20 | 225 | 79 | 1689 | 1626 | 63 | 14 / 7 | 21 / 21 |

- H6B reference repeated: 1,224 attempts / 1,134 accepted / 90 limited exactly. Rate limiting observed is reproducible under historical polling cadence.
- 20 shops/200 foreground: in second virtual minute 603 authenticated attempts, 600 accepted, 3 rejected (one Merchant orders, one Customer history, one Customer inbox). Critical order oversubscription is a blocker, even at ~0.20% aggregate rejection.
- 20 shops/225 foreground: 663 authenticated attempts in second minute, 600 accepted, 63 rejected (14 order inbox, 7 merchant shop, 21 customer history, 21 notification inbox). 3.73% aggregate rejection. All 75 quote requests accepted in this modeled arrival sequence, not proof of actual checkout safety.
- 20 shops/225 fully active plus all-menu batching stress: 3,240 attempts, 1,800 accepted, 1,440 limited (44.44%); first window hit shared 1,200, second hit authenticated 600. Even quotes limited (36 of 75). 10 shops/200 foreground passes this read-only fixture without 429, but subsequent active surge or mutations can exceed capacity. Not a launch allowance.
- 20/225 mixed mock DB/RPC demand: 2,805 operations incl. 441 claims, 598 view reads, 587 orders reads plus 146 unfinished-order reads and 292 base shop reads; read amplification is not hosted query latency.
- Paced loopback: 240/240 accepted, 29.503 seconds, 8.13 req/s, p95 4.325 ms, p99 5.148 ms, CPU 576.869 ms, peak RSS 229,822,464 bytes, event-loop p95 11.125 ms, no external provider sends. This is a short four-request-batch paced subset with mocks, not database/network throughput, full lunch service, or hosted SLA.

**NO-GO remains.** At 225 accounts total, foreground activity may vary; 100 or fewer foreground users completed both tested shop counts with no artificial 429, but full real lunch demand introduces order mutations, provider latency, browser reconnect and notification recovery. Need capacity correction/rehearsal with conservative headroom, no weakened security, no automatic mutation replay, no suppression of critical order reconciliation, no cap changes by default. Proposed next gate: R0 staging-only resume preflight, then evidence-based poll/admission/load correction while preserving all H5/H7 requirements. No acceptance of Production or public write activation.
