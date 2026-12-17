# L4-PG4 original Customer lifecycle and peak-capacity gate (2026-12-18)
Status: **NO-GO; test-only investigation pending CI evidence.** Parent draft #296, final PG3 run 50149986286; exact Merchant 8dcf9f8e55a46f1cee8ef58a3b329eff9c905976, Customer 7c58a8c3c2442b5590da690ad0112b7ecf03e871. No runtime/UI/schema edits, hosted access, merges, public orders, or paid resources authorized.

## Evidence plan
- Exact original App.tsx React history/inbox effect mounted in Chromium; compare test-only concurrent stream candidate, preserving original state setters and ownership filtering, with real original client, session generation, deadline, polling and scoped backoff modules. Synthetic HTTP fixture writes real NDJSON chunks and can hold or truncate either part; not a full application render, actual hosted stream or real Firebase/DB evidence.
- Expected security counterexample: original second request checks auth after first completes; a stream authenticated once at start can return subsequent data after server-side revocation. This is a must-not-ship condition, not a successful security acceptance.
- Actual nearby reader receives first verified menu and reports partial failure; card mapping is fixture-only.
- Separate actual compiled route workload replays PG3 prototype with 10/20 shops and 225/275 all-active customers, five virtual minutes, both ordinary and balanced phase. Analytical authentication and total demand bounds exclude checkout and reconnect. No unapproved changes to admission or recovery cadence.
- No mock success counted as hosted readiness. All PG1–PG3 outstanding actual backup, staging schema, hosted isolation, pickup quote and real device/provider gates remain open; canonical issue #73 remains open.
