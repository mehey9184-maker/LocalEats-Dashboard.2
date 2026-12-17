# LocalEats Merchant/API — AI handover entry point
Review draft, 2026-11-24. The canonical cross-app guide and decision register is in Customer repository docs/LOCALEATS_AI_HANDOVER.md: [review branch](https://github.com/mehey9184-maker/LocalEats-app/blob/docs/l4-h1-ai-handover-20261124/docs/LOCALEATS_AI_HANDOVER.md) (after approved merge use main). [L4-H1 audit](https://github.com/mehey9184-maker/LocalEats-app/blob/docs/l4-h1-ai-handover-20261124/docs/LOCALEATS_L4_H1_AUDIT.md). Do not create competing decision registers.

Read AGENTS.md, Vendor_LocalEats_App_Functionality_Documentation.md and .agents/skills/localeats-merchant-pickup/SKILL.md. The older Firestore architecture and local fallback history are not authority for protected business operations. Verify current API entrypoints, auth, database ownership, routes and flags in source. Document any direct client protected writes as findings, not approved designs. Merchant workflow: approved owner, live shop/menu, accept/prepare/ready, physical payment and collection only after server confirmation. Never activate rider/delivery/LocalPay, online capture or subscriptions. Preserve original UI. Use the new engineering-handover skill for general maintenance.

Source baseline: [#240](https://github.com/mehey9184-maker/LocalEats-Dashboard.2/pull/240) merged 2026-11-23, merge commit 45eb99d93c60efc0bfafcaa866d7a17f829fab28, not production acceptance. [#239](https://github.com/mehey9184-maker/LocalEats-Dashboard.2/pull/239) remains draft, isolated fictional workshop, no real-device pass. Root package.json inspected; candidate overlapping maps and legacy SDKs require usage analysis, not deletion. Check exact main SHA and package locks before H1B. Graphify busy, full dependency audit and fresh build/test not yet performed. No new runtime changes or cost authorized here.

Append cross-app decisions to canonical Customer register; sync relevant Merchant functionality sections with evidence and link. Do not put credentials, customer data or private backup artifacts into either repo.

## H1B update — 2026-11-24
See [canonical pinned source inventory](https://github.com/mehey9184-maker/LocalEats-app/blob/docs/l4-h1-ai-handover-20261124/docs/LOCALEATS_L4_H1B_SOURCE_INVENTORY.md). API root confirmed as localeats-api/, exact main SHA 45eb99d93c60efc0bfafcaa866d7a17f829fab28, 465 tracked blobs, Graphify 2,383 nodes/4,772 edges at matching SHA. Direct shop SDK operation and auth revocation candidates documented; reachability/security and fresh isolated tests not yet verified. Future C++ is a proposed benchmark-led option only; no native dependency added.


## L4-PG1 release gate — 2026-12-17
Read [PG1 record](LOCALEATS_L4_PG1_STAGING_CADENCE_20261217.md) and [PG0 release gate](LOCALEATS_L4_PILOT_RELEASE_GATE_20261217.md). Staging ACTIVE_HEALTHY after owner-authorized in-place R0 resume; Production INACTIVE. Remaining blockers and exact source-cadence run 50144232635 preserved, no app/runtime/UI/schema change, no public pickup. Canonical release gate issue #73 remains open.


## L4-PG2 — 2026-12-17
[PG2 evidence and decisions](LOCALEATS_L4_PG2_DISPOSABLE_PARITY_20261217.md), draft #295 based on #294; final run 50147563550 (2/2) and H2B 50147563618 PASS. Full synthetic-only PG17 restoration and rollback passed, stage-shaped archived coordinate prerequisite rejected before mutation. Actual backup and staging/hosted parity not proven. Capacity model 10–20 shops, 225/275 customers: public catalog lower bound insufficient at 20/225 and 275; protected-read correction remains a release blocker. Keep issue #73 open and public orders disabled. No runtime or UI, Production, hosted staging, historical draft or paid-resource changes.


## L4-PG3 — 2026-12-17
[PG3 record](LOCALEATS_L4_PG3_CAPACITY_CORRECTIONS_20261217.md), #296 from #295, final 50149986286 + 50149985103 PASS. Narrow bounded configured public pilot query in draft runtime only (100→20 fixture rows; keep publication/approval guard). Test-only independent streams 0 mixed-workload 429 at 20/275, 957/957 concurrent reconnect; sustained all-active stress 476 rate-limited, real hosted/mounted and actual backup/schema/security gates still open. No stream routes mounted, no cap/notification weakening or live changes. Issue #73 stays open and public pickup NO-GO; original UI and prior drafts preserved.


## L4-PG4 — 2026-12-18 original Customer lifecycle and peak gate (draft only)
[PG4 record](LOCALEATS_L4_PG4_CUSTOMER_PEAK_20261218.md), Merchant draft #297 from #296, exact run 50185681015 both jobs and H2B 50185681072 PASS, 259 API+5 strict Preview+4 pinned crossrepo+3 Customer deadline tests. Independent stream/browser fixture passes timing, partial/cancel/backoff/generation; revocation-between-reads counterexample blocks transport adoption. Original same-UID stale response reproduced; Customer #206 run 50186861927 PASS 252 tests, TypeScript/build, guarded original separate-read lifecycle. 10/225 all-active prototype 4875/4875; 10/275 151 limited; 20/225 concentrated 42 limited vs distributed 5175/5175; 20/275 476 limited, phase shift 473, steady auth 670>600 before quotes. No capacity runtime stream/cap changes, unproven hosted/schema/backup/quote/device/security gates retained; #73 open, public orders NO-GO. Production, original UI, prior drafts and R0 preserved.
