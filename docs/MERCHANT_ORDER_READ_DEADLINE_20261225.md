# Merchant H02 — bounded authenticated order inbox recovery

Source baseline: Merchant main `4014b1a40c39cebf39f14d0a7475e93553a0f841`. Candidate only; no hosted or GitHub changes.

The current shop's authenticated inbox has one coalesced read with a **12-second** end-to-end deadline (under its existing 15-second active polling cadence). The coordinator races the entire operation, including Firebase token retrieval, GET and response decode, against local cancellation; the underlying transport receives an AbortSignal. Firebase token retrieval may ignore cancellation, so the authenticated account/generation and current scope are rechecked before fetch, immediately after fetch and after decode. A late response cannot publish rows or change the current read's backoff. A shop/account change aborts the old attempt immediately and clears the prior state as before. A settled result is checked again immediately before UI application, so a superseded result cannot overwrite a newer verification.

Timeouts preserve only the current shop's last verified in-memory rows, mark them as stale via the existing warning and enable genuine manual Retry. No fake empty inbox, automatic mutation replay, cache, order status, total, payment, pickup activation or backend change was added. The existing warning and its real Retry button are shared with an isolated fixture, with visual wording preserved.

## Local verification
- Pre-change reproduction: hung test timed out at 500 ms, immediate scope cancellation and current-result protection were absent.
- 17/17 focused coordinator, real API adapter mocked token/fetch/json, current-scope and existing inbox/cache tests passed.
- 5/5 existing synthetic 30-minute outage / 300 virtual orders across 20 shops regression passed using the already-built local API fixture.
- 20/20 merchant pickup/payment/marketing boundary tests passed.
- TypeScript check passed (no compiler output).
- Isolated Chromium 320/390px: actual shared warning and Retry, preserved last verified unpaid R25 row, successful new verified row, late expired response ignored, no external requests or page errors.

Production physical connectivity and hosted order delivery remain separate release gates. Browser fixture uses synthetic data and injected short timeout; production keeps the real 12-second bound.
