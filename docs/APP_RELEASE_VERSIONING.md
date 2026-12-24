# App release versions

Version `1.0.1` is the first recorded release entry; the existing package metadata was `1.0.0`.
This is not a recreation of historical deployments.

- Patch (`x.y.Z`): fixes and small compatibility-safe improvements.
- Minor (`x.Y.0`): new backwards-compatible functionality.
- Major (`X.0.0`): incompatible changes requiring a release plan.

When preparing a release, update `package.json`, the root version metadata of `package-lock.json` and prepend a matching entry in `release-history.json`. Include only changes present in that release. Run `node --test tests/release-version.test.mjs` along with the standard checks; do not claim a release is live until its production deployment has been verified.

Settings displays the app bundle's package version; no network request, polling, user information or database read is required. The existing service worker continues to distinguish the exact Vercel commit or local build identity from other installations. Semver is a human-facing release label, not the update-control identity or an authorization value. No order, payment, notification, rider or API features are enabled by this change.
