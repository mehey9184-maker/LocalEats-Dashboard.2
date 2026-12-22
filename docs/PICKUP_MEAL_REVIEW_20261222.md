# Pickup meal review — gated release source (2026-12-22)

Owner approved GitHub main integration and frontend release. The review table migration, API deployment and activation are separate: no live schema or flag change was authorized or executed.

- The merchant confirms actual payment and collection. Customer acknowledgement does not mutate the order.
- After 20 minutes from the authenticated customer's paid, collected order event, a compact restaurant-specific prompt is eligible. Later delays an hour; Skip and submitted are terminal per order. Optional comment.
- API and SQL bind the authenticated identity, use server collection time, gate feature off by default, reject ineligible/early/cross-account requests and enforce unique idempotent results.
- The SQL file remains under supabase/drafts, not an automatic migration. Before activating, verify schema parity and staging role isolation, confirm deployment and flags, perform one controlled test; do not grant public RPC access. Public aggregates and merchant review reporting remain deferred.

Evidence: 246 API tests, 267 Customer tests, disposable PGlite review rehearsal, four browser viewport tests, and hosted Cloudflare fixture. Preview: https://da0c171f.localeats-ui-stress-preview.pages.dev/reviews/tests/pickup-meal-review-fixture
