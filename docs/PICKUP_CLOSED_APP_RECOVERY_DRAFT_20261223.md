# Closed-app pickup recovery — draft, not enabled

The Ready transition already commits the authoritative order, event and durable push outbox. Immediate delivery and authenticated notification reads can drain the existing queue. A process exit after the commit but before the provider call leaves a pending row that must not depend on either app opening again.

## Candidate
- Reuse the existing recipient-scoped claim, 30-second lease, current-token/Ready check, retry cap and fenced completion. Do not invent a second event system or mutate order/payment state.
- The draft service-only `pickup_due_push_recipients()` reads at most ten ordered due candidates and returns at most five distinct recipient slots, without tokens. The API candidate `drainScheduledPickupPush` has one shared five-second provider budget and at most one claim per slot. Idle invocation reads once, sends zero. Results are attempt counts, not confirmed device receipts. The existing API routes are untouched.
- Consider a conditional Supabase Cron check on the existing indexed outbox: if work is actually due, call a dedicated internal API endpoint via a scoped, rotated secret and a bounded POST. No Vercel request when idle. Alternative: existing Cloudflare scheduled worker with five-minute recovery fallback, up to 8,640 ticks per 30 days; direct Ready sends stay immediate. Verify plan, quota, authorization, no duplicate parallel dispatch beyond database lease fencing, provider limits, and actual background device delivery before selecting a production option.
- Do not add pg_cron/pg_net, a database migration, a secret, a route, a hosted schedule, new FCM traffic, or billing in this draft. Future endpoint must be server-only, default off, authenticated, preserve existing admission/read-only gates, log only safe counts, and reject user-controlled recipient IDs. Roll back by disabling the schedule and gate, preserving orders/events/outbox.

## Rehearsal
- Full API test suite includes scheduler logic tests for empty queue, rejected malformed result, selected recipient and invalid-token/no-longer-Ready sendability.
- Disposable PGlite test persists synthetic Ready/outbox, closes and reopens the database, denies browser roles, bounds the due list, leaves future and leased jobs alone, checks expired-lease recovery and rejects a stale completion fence. The finishing acknowledgement is synthetic, not physical delivery.
- Reproduce PGlite test with the isolated `@electric-sql/pglite` dependency and `node supabase/drafts/tests/pickup_scheduled_recovery.pglite.mjs` (never point tests at a hosted database).
- Remaining acceptance: review exact deployed schema/grants and scheduler choice; staging-only end-to-end secure trigger, crash before FCM send, crash after acceptance but before finish (deduplicate by event ID, acknowledge provider ambiguity), revocation, collection-before-send, 0/5/100/10,000 pending workload and schedule budget. Actual Android/Windows receipt still needs physical-device verification.

Official reference: https://supabase.com/docs/guides/cron ; https://supabase.com/docs/guides/functions/schedule-functions ; https://developers.cloudflare.com/workers/platform/limits/
