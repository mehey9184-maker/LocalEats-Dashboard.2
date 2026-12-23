# Local Admin Step 3B — immutable action trail (draft)

Existing system already has `shop_approval_events` for shop approval transitions. Preserve that history and its established transition path; don't replace or duplicate it. A metadata-only live schema check confirmed `admin_users` columns and no table named like %audit%. No account or event rows were retrieved.

## Scope

Prepare a new append-only request/result trail for account block, unblock and password-reset requests. No operation is executed by this SQL; there are no live API routes, flags, emails or account changes. Owner-only authorization must precede the ledger; existing Admin directory is also default-off.

1. Verify non-revoked Firebase token, active super-admin and separately configured owner UID. Require recent authentication/MFA policy before privileged calls. Show target and explicit confirmation; use bounded reason codes, no email, token, password, payment details, free text or raw provider errors in ledger.
2. Allocate one request UUID per intent, reuse on retry; record the request before the external call. Claim false means do not call the provider. The UUID uniqueness prevents replay of the same request. A transaction advisory lock serializes claims per target, refusing any second claim while an earlier request is pending or uncertain. The future handler still needs a one-time confirmation token and current-state verification, including duplicates after a completed request.
3. Protect all administrator accounts, even inactive, from this route; use separate privileged recovery procedure. Block must revoke sessions, verify actual status; password reset must send through authorized identity provider, never reveal reset tokens.
4. Record one immutable result: succeeded only when provider effect verified, failed for definitive failure, uncertain when provider status ambiguous. No result means pending/needs reconciliation; never silently retry. Later reconciliation is a separate append-only event to be designed; do not overwrite history. If result logging fails, report unknown and reconcile, not duplicate action.
5. Restricted read-only history should show actor, target ID, action, UTC timestamp converted for owner, reason code and outcome; required pagination, no exporting by default. Future refunds and feature flags need their own verified payment/flag contracts and audit actions; no pay-at-shop refund button. No impersonation; scoped support view only.

## Controls and evidence

- Tables RLS enabled and anon/authenticated/public have no read/write/execute access. service_role has select/insert for invoker functions only by application convention; SQL grants cannot restrict it to a particular application call. It cannot update, delete or truncate tables under these grants. Database owner can alter/delete history and service role can insert directly, so append-only for API role, not tamper-proof.
- Database active-super-admin check before claim; protect admin targets. Request/result identifiers are immutable by role privileges. Existing server must add exact owner gate and recent auth before executing actions. Completion uses original actor even if access changed during provider call, to preserve attempted outcome.
- PGlite test: both browser roles denied; ordinary/inactive actor denied; admin targets denied; invalid reason denied; same request ID never claimed twice even with changed target; distinct request blocked during pending/uncertain; unrelated target permitted; other actor cannot complete; only one outcome; pending and uncertain distinct; service_role update/delete/truncate denied.
- No live migration; staging parity/grants, retention policy, authenticated/API action flow, failures and concurrency acceptance needed before any deployment. The current draft is a database rehearsal only.

