# LocalEats Vendor App - Functionality & Architecture Documentation

## First public pickup local preparation — 2026-12-20

The existing API previously admitted only one configured customer and the fictional My-Kota shop. The local release candidate now supports public pickup when `PICKUP_PUBLIC_ORDERING_ENABLED=true` and `PICKUP_WRITES_ENABLED=true`, using `PUBLIC_CATALOG_PILOT_SHOP_IDS` for discovery and new-order admission. The fictional shop is excluded in public mode; an empty public list avoids database catalog reads and publishes no vendors. Existing authorized public orders may be replayed and completed after unpublication; original controlled mode, authenticated ownership, pricing, 4 km boundary, idempotency, independent payment and collection, and delivery restrictions are preserved. Configure each real vendor's actual pay-at-shop methods during onboarding using the existing authorized database routine before publication. The dashboard's original UI is unchanged. Local API, frontend, cross-repo, browser onboarding and synthetic PostgreSQL journeys passed; hosted schema, approved account access and external notification delivery still require confirmation before activation. No hosted changes, merges, deployed flags or charges occurred.

## L4-H3A / H3B — 2026-11-25
H3A verified 252/252 API/Preview tests (45504206209). H3B [ADR-018](docs/LOCALEATS_L4_H3B_CATALOG_ACL.md) records raw Supabase catalog exposure, legacy anon diagnostic and Firestore compatibility bridge distinction. Review-only SQL revokes direct browser catalog privileges and policies, preserves API service role; disposable PG17 real-role and policy-drift rollback tests pending. No hosted grants, UI or runtime changes. Complete consumer and release review required before any apply.

## L4-H2E / H3A — security hardening, 2026-11-25
H2E combined isolated run 45502520316 passed 4/4 jobs, 665 test entries plus browser and database transaction assertions. H3A draft requires Firebase revoked/disabled checks on ordinary protected API routes and redacts provider denial logs. See [ADR-017](docs/LOCALEATS_L4_H3A_SECURITY_BASELINE.md) for exact candidate, read-only hosted RLS/grant findings and outstanding catalog security work. No hosted grants or rules altered. API tests pending; real provider latency/quota and devices unverified.

## L4-H2D.1 transaction and geographic parity follow-up — 2026-11-25
Disposable PostgreSQL run 45501668363 passed all observed-lock races, rollback, archive and restore checks. Read-only hosted catalog confirmed the legacy town guard in pickup_create_order while API uses distance-only eligibility. See [ADR-015/016](docs/LOCALEATS_L4_H2D1_DB_INTEGRITY.md). Review-only SQL candidate and corrected lab run 45502262793 remain pending; no hosted application, UI change, pilot expansion, or release authorization.

## L4-H2D / H2D.1 authoritative pickup verification — 2026-11-25 (draft)
The corrected H2D API run [45501245385](https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45501245385) passed 247/247 API and 5/5 Preview tests, including a 144-case pure lifecycle matrix. The test-only compile defect was repaired with a fully typed synthetic order; the strict cash/card-machine input validation remains. No UI or hosted change. See [ADR-014](docs/LOCALEATS_L4_H2D_AUTHORITATIVE_RULES.md).
[ADR-015](docs/LOCALEATS_L4_H2D1_DB_INTEGRITY.md) adds an isolated, network-disabled PostgreSQL 17 rehearsal of archived pickup SQL, with actual lock-observation checks for duplicate creation, competing payments and duplicate collection; explicit rollback and stale pricing/availability rejection checks. Pinned lab source 2f23f64139fa8882f68a43dbd3f9254652b27d9b; [run 45501515737](https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45501515737) pending at writing. Historical town-text restriction differs from current distance-only API policy; effective deployed SQL parity remains unverified. Neither archived migrations nor hosted rules changed. Drafts #250 Merchant and #150 Customer, no main merge or deployment.

## L4-H1 engineering handover — 2026-11-24 (documentation review)
Read [the AI handover](docs/LOCALEATS_AI_HANDOVER.md) for the dated cross-app orientation, decision log, source evidence and remaining launch gates. Use `.agents/skills/localeats-engineering-handover/SKILL.md` for engineering continuity and code health, in addition to existing pickup-specific instructions. Historical notes below are not authorization to revive legacy flows. Verify live source and environment; no Production deployment, merge, real orders, live writes, paid services or deletion of deferred features from this audit. Record important decisions and update relevant functionality documentation with exact test evidence.


## Default merchant pictures — 2026-11-22 (draft, UI-only)
The Merchant Dashboard uses reusable `MerchantPhoto` across Menu, Home inventory and Shop Profile. Uploaded item/merchant images remain primary; missing, known legacy placeholder and failed URLs render a neutral branded food/store icon instead of a broken photo or unrelated stock image. The Storefront banner retains the shop name adjacent to its default store icon. The account profile falls back to local initials (or a person glyph when no name is supplied), including when an uploaded URL fails, without altering saved URLs. `tests/default-image-fallback.test.mjs` checks these display contracts. No item data or imagery is inserted into Supabase, Firebase, R2 or Cloudinary; the original upload controls and layout remain. Pickup ordering, payments, production flags, CORS, GPS, and API writes are unchanged. Preview/draft only, subject to owner visual review.


## Merchant Marketing and print QR studio — 2026-11-21

Prepared on a focused branch from main b7e003700b0320aa1dae5efc90e427fcc6dfa8c9. The original Marketing page, navigation, brand colours, menu reads, social tools and optional clearly labelled Rewards teaser remain. Counter/window signs use a shared shop-scoped QR generator and A4/A5 PDF layout: verified www.localeatssa.co.za at the top, short invitation, existing LocalEats icon embedded in the QR, high-contrast modules, four-module quiet zone and H error correction. The plain-QR option supports difficult printers. The owner-supplied bag reference is adapted into a generated LocalEats serving-dome frame, with a small centred existing logo, dotted data modules and rounded finder eyes. Reserved timing/alignment modules stay exact; classic square rendering remains selectable. The same framed PNG feeds the live sign preview and both PDF exports. The reference QR data is never reused. Exports wait for the selected shop's current QR; failed generation offers retry, and PDFs exclude dashboard controls. No unverified localeats.co.za address or dine-in/table-order parameters are introduced.

The active Campaign/Offer tools now use a small menu-message draft editor. Drafts save on the current device and never claim publication, delivery, voucher activation, discount enforcement or push sending. Legacy simulator components are retained in source but are not mounted from Marketing. Customer activity shows shop-ID-scoped loaded order records without targeted promotional contact actions; no marketing permission is inferred from order contact details. Summary counts omit invented customer identities and average order value is explicitly not paid revenue or campaign attribution.

Guidance: Corey Haines marketingskills, reviewed commit 5b2b400eec1e7e1cec76245a715d0b0d4fd2a9c1 (product-marketing, copywriting, social and analytics principles). No hosted AI, paid messaging, third-party marketing account connection, backend/schema mutation or activation-flag change is included. Automated tests cover link validation, print output, safe draft language, shop isolation and payment-fact separation. Local browser checks use labelled sample data. Physical printed scanning and owner design review remain release gates; this is not a Production deployment.


The Customer history API provides authenticated 50-row pages with a timestamp/ID cursor and a has_more flag. The original recent feed retains its 50-row limit and now uses the same deterministic timestamp/ID ordering. Each query filters to the Firebase UID before paging.

## Isolated Firebase staging configuration — 2026-11-05

The Dashboard previously preferred bundled Firebase values even when staging environment values were supplied. Staging builds now explicitly select `VITE_FIREBASE_CONFIG_SOURCE=environment` and provide all six Firebase app values. Incomplete environment configurations fail before Firebase initializes. The Firestore database is selected with `VITE_FIREBASE_FIRESTORE_DATABASE_ID`, defaulting to `(default)` in that mode. Existing deployments continue using their bundled configuration unless opted in. This does not activate ordering or deploy security rules. `tests/firebase-environment.test.mjs` captures the Firebase SDK initialization arguments to verify both staging isolation and existing-build compatibility.

**Application Name**: LocalEats Vendor (Merchant Dashboard & Operations Platform)  
**Platform**: React 18+ (Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide React)  
**Backend & Persistence**: Google Cloud Firestore & Firebase Authentication (`src/lib/firebase.ts`) with Firestore Compatibility Bridge (`src/lib/supabase.ts`)

---

## 1. Executive Summary & Business Stakeholder Directives

LocalEats Vendor is the mission-critical merchant operating system for local food establishments and restaurants. Designed with Swiss-Modern aesthetics and high operational ergonomics, the app provides real-time order fulfillment, instant inventory controls, rider dispatch/handshake management, sales analytics, and thermal printer integration.

### Core Directives:
1. **Zero-Guesswork Location Engine**: All maps and shop locations prioritize numeric latitude (`lat`) and longitude (`lng`) floats over plain text addresses.
2. **Defensive Database & Cache Resilience**: Automatic fallback to local storage cache (`localStorage`) ensuring the vendor interface never crashes or stalls during intermittent network connectivity.
3. **High-Contrast Touch & Responsive UI**: Minimum 44-46px touch targets, warm coral accents (`#FF5A36`), bold charcoal typography, instant haptic and audible kitchen alerts.
4. **Autonomous Operational Reliability**: Self-contained background workflows for audio kitchen alarms, ESC/POS Bluetooth/USB thermal printing, and multi-channel notification systems.
5. **Stabilized Crash Recovery Protocol**: Max recovery attempts capped at 1; delegates fatal render errors directly to React's `ErrorBoundary` to prevent infinite reload loops and DOM manipulation clashes.
6. **Fail-Closed Merchant Identity**: Firebase Auth is authoritative and the merchant API is the only source of the authenticated merchant's shop. Failed signup never creates a local authenticated identity or accepts shop ownership metadata. Shop state starts empty; only an authenticated merchant-shop `404` whose JSON error is exactly `Merchant shop not mapped` opens mandatory shop creation. Unexpected `404`, network, and other API failures keep the dashboard locked behind retry/sign-out controls. Operational access requires an API-returned shop with `approval_status: "approved"`; cached menu records are restored only after their `shop_id` matches that API-verified owned shop. Migration utilities preserve string shop IDs without inferring owners or default shops.

---

## 2. Verified Firebase Infrastructure & Persistence Architecture

The application is natively integrated with Google Cloud Firebase:
* **Firebase Project ID**: `localeats-5e26e`
* **Firestore Database Instance**: `ai-studio-localeatsvendord-a61b068b-3029-4d93-ba41-626b03a23bbe`
* **Firebase Authentication**: Email/password and Google provider sessions, with user profiles hydrated from `/users/{userId}`.
* **Firestore Security Rules**: Deployed version 2 security rules enforcing strict relational access control and default-deny policies.
* **Server-Authoritative Operations**: Authoritative mutations (e.g., `createOrder`, mission dispatch, payment settlement) run through server-side Cloud Functions / Admin SDK to guarantee financial integrity.

---

## 3. Core Data Models & Relational Ownership Architecture

### 3.1 Canonical User Model (`/users/{userId}`)
* Document path: `/users/{userId}` where `{userId}` equals the authenticated Firebase Auth `uid`.
* Users have exclusive read/write access to their own user profile document.
* Arbitrary public listing of user documents is blocked by default.

### 3.2 Shop Ownership Model (`/shops/{shopId}`)
* Document path: `/shops/{shopId}` (e.g. `/shops/18` for *My-Kota*).
* Schema stores `owner_id: string` matching the merchant's Firebase Auth `uid`.
* **Relational Ownership Resolution (`isShopOwner(shopId)`)**: Evaluates `exists(/databases/.../shops/$(string(shopId)))` and verifies `get(...).data.owner_id == request.auth.uid`.
* **Client Ownership Resolution**: `MerchantApi.getMerchantShop()` is the only source that populates the authenticated merchant's shop state, and verified ownership is registered for the exact Firebase UID before the shop becomes current. Firestore shop listings, realtime shop subscriptions, Supabase shop scans, browser caches, and authentication metadata cannot establish or repair ownership. Cached menu data is tenant-filtered against API-verified shop IDs before restoration, and menu saves re-verify their candidate shop IDs.
* **Type-Cast Robustness**: Uses `string(shopId)` to seamlessly support both numeric (`18`) and string (`"18"`) identifiers.
* **Access Rules**: Public read for customer storefront discovery and vendor profile loading; write/update/delete restricted to the verified shop owner (`owner_id == auth.uid`).

#### 3.2.1 Merchant Shop Creation & Approval Gate
* **Authoritative Resolution**: After Firebase authentication, the client resolves the merchant shop only through `GET /api/v1/merchant/shop`. The exact returned shop ID is registered against the exact Firebase UID; cache, browser metadata, Firestore listings, and Supabase scans cannot establish ownership.
* **Mandatory No-Shop Flow**: Only a JSON `404` response with `error: "Merchant shop not mapped"` displays the full-screen shop-creation form. Non-JSON, malformed, or unexpected `404` responses, network failures, and all other HTTP failures display a fail-closed verification error with retry and sign-out actions, never onboarding.
* **No-Shop Lifecycle**: Firebase authentication → `GET /api/v1/merchant/shop` → `404` → mandatory **Create Your Shop** → required Cloudinary logo upload → authenticated `POST /api/v1/merchant/shop` → Supabase pending shop → approval gate.
* **Merchant-Friendly Setup**: Mandatory shop creation is presented as three focused steps covering business details, location, and final review. Merchants choose a recognizable category, enter a familiar South African phone number that is normalized to `+27` before submission, and confirm hidden numeric coordinates through browser location or the existing Leaflet map. Description and story remain optional, while the shop image and physical location remain required.
* **Server-Owned Creation**: The form sends only the approved shop profile fields to authenticated `POST /api/v1/merchant/shop`. The backend remains responsible for assigning ownership and initial approval/activation state. The client accepts the exact returned shop and does not synthesize or repair ownership data.
* **Approval Gate**: Newly created, rejected, suspended, or otherwise unapproved shops remain outside the operational dashboard. Only `approval_status: "approved"` enables orders, menu loading, realtime subscriptions, shop-hour automation, and heartbeat activity.
* **Merchant Review States**: The approval gate gives pending, rejected, and suspended merchants distinct business-friendly explanations while keeping operational access locked. Backend-provided approval reasons are trimmed and rendered only as plain text; the gate offers status refresh and sign-out actions without browser-controlled approval, editing, or resubmission.

#### 3.2.2 Server-Side Super Admin Authorization Foundation
* **Authoritative Request Chain**: Future `/api/v1/admin/*` handlers run only after the LocalEats API verifies a Firebase ID token with revocation checking and confirms the verified Firebase UID against `public.admin_users` with `role = 'super_admin'` and `is_active = true`.
* **No Browser Authority**: Email, frontend role labels, local storage, request body/query/header role claims, Firestore, mock data, and cached role data cannot grant administrator access. Every sensitive admin request performs a fresh server-side `admin_users` lookup.
* **Fail-Closed Contract**: Missing, malformed, invalid, expired, revoked, or disabled Firebase authentication returns a generic `401`. A valid Firebase identity without active super-admin authorization returns a generic `403`. Database failures return a generic server error and never degrade into an authorization denial or fallback.
* **B2 Identity Surface**: `GET /api/v1/admin/me` exercises the authentication and authorization middleware and returns only the verified UID, Firebase email, and server-established role.
* **B3 Shop Review Reads**: `GET /api/v1/admin/shops` returns a bounded, explicitly allowlisted review overview from `public.shops`, defaults to unarchived pending submissions, supports validated status/limit/offset filters, and orders newest submissions first with shop ID as a deterministic tie-breaker. `GET /api/v1/admin/shops/:shopId` returns an explicit allowlist for one unarchived shop. Both routes reuse the B2 middleware chain, send `Cache-Control: no-store`, fail closed on database errors, and perform no writes. Lifecycle mutations are handled separately by the B4 atomic approval transition endpoint.
* **B4 Atomic Approval Transition**: `POST /api/v1/admin/shops/:shopId/approval` accepts one allowlisted lifecycle action with the caller's optimistic `expected_status` and any required reason. The acting UID comes only from the server-established admin context. The API delegates the sole write to `public.transition_shop_approval`, whose locked transition matrix, row lock, state comparison, active-admin recheck, shop update, and approval audit event execute atomically. Reject and suspend force the shop inactive; approve preserves `is_active`, while reinstate preserves the inactive state established by suspension. Neither action auto-opens the shop, and the API provides no batch approval path.
* **B7A Super Admin CORS Readiness**: The API optionally accepts one exact browser origin from `SUPER_ADMIN_ORIGIN`. Blank or malformed values add no allowed origin. This does not alter the existing exact Merchant Dashboard production origin or the constrained HTTPS preview-host prefix/suffix policy, and all `/api/v1/admin/*` routes continue to require server-side Firebase authentication and active `super_admin` authorization.
* **Super Admin Frontend Integration Status**: The secure Super Admin feature branch uses Firebase project `localeats-5e26e` with real Firebase client authentication, verifies authorization through `GET /api/v1/admin/me`, and performs shop review through the centralized LocalEats Admin API. Its active runtime no longer includes legacy anonymous authentication or Firestore authority. The Super Admin application has not yet been deployed to Vercel.

### 3.3 Menu Items Model (`/menu_items/{itemId}`)
* Child documents storing `shop_id` (numeric or string) pointing to the parent `/shops/{shopId}`, `name`, `price`, `category`, `description` (unmodified plain text), `dietary_tags` (array of string tags, e.g. `["Vegetarian", "Spicy"]`), `stock_quantity`, `is_available`, and `image_url`.
* Does **not** require an `owner_id` field on the menu item itself.
* **Access Rules**:
  * `read`: Public read (`if true;`) enabling client app browsing and rider pickup inspection.
  * `create`: Restricted to the owner of the referenced shop via `isShopOwner(request.resource.data.shop_id)`.
  * `update`: Restricted to the shop owner with `unchanged('shop_id')` immobility.
  * `delete`: Restricted to the shop owner (`isShopOwner(resource.data.shop_id)`).
* **Realtime Sync**: Connected via Firestore `onSnapshot` channel `menu_items_{shopId}` for live item toggles.

### 3.4 Orders Model (`/orders/{orderId}`)
* Central fulfillment collection storing `shop_id`, `user_id` (customer), `rider_id` (assigned courier), `delivery_status`, and financial fields (`total_price`, `subtotal`, `delivery_fee`, `service_fee`, `payment_status`).
* **Creation Security**: Direct client creation is blocked (`allow create: if false;`). Order creation is strictly server-authoritative via the `createOrder` Cloud Function.
* **Read Access**: Authenticated customer reads own orders (`user_id == auth.uid`); merchant reads own shop orders (`isShopOwner(shop_id)`); riders read unassigned pool orders (`delivery_status == "finding_rider"`) or assigned orders (`rider_id == auth.uid`).
* **Update Security**: Operational transitions permitted (kitchen workflow `accepted` / `preparing` / `ready_for_pickup`) while financial fields, payment status, customer ID, and shop ID are strictly immutable (`orderFinancialsAndCoreUnchanged()`).

### 3.5 Rider Profiles Model (`/rider_profiles/{riderId}`)
* Stores courier operational fields: `id`, `full_name`, `phone`, `vehicle_type`, `status`, `is_online`, `current_latitude`, `current_longitude`, and `updated_at`.
* Stores server-managed fields: `total_earnings`, `total_deliveries`, `active_points`, `rating`, `verification_status`.
* **Current Authenticated-Read Architecture**: 
  * The Merchant Dashboard queries connected drivers via `supabase.from("rider_profiles").in("id", riderIds)` to render live map telemetry and driver contact cards.
  * `allow read: if isAuthenticated();` allows authenticated platform users to access active courier operational profiles.
  * *Security/Privacy Trade-off*: Documented known architectural trade-off necessary to support the current multi-ID query without breaking live map tracking.
  * *Future Planned Architecture (NOT CURRENT)*: Active delivery coordinates will be mirrored into `orders/{orderId}.rider_location` and driver display metadata embedded into `rider_connections`, enabling `/rider_profiles` to be locked to self-only reads.
* **Write Security**: Couriers can only update their own profile (`auth.uid == riderId`); server-managed financial, rating, and verification fields remain immutable (`riderFinancialsAndRatingsUnchanged()`).

### 3.6 Rider Connections Model (`/rider_connections/{connectionId}`)
* Manages merchant fleet pairings, handshake links, and Pairing Ciphers.
* Stores `shop_id`, `rider_id`, `status`, `is_verified`, and timestamps.
* **Access Rules**:
  * `read`: Permitted for the shop owner (`isShopOwner(shop_id)`) and the connected rider (`rider_id == auth.uid`).
  * `create`: Restricted to the shop owner inviting/pairing couriers.
  * `update`: Merchants manage full connection; riders may only update operational presence (`status`, `active_mission_id`, `updated_at`) with `shop_id` and `rider_id` locked.
  * `delete`: Restricted to the shop owner.

### 3.7 Chat Messages Model (`/chat_messages/{messageId}`)
* Order-scoped direct communication between customer, merchant, and assigned courier.
* Stores `order_id`, `shop_id`, `user_id`, `sender_id`, `sender_type`, `content`, `is_read`, `read_at`, `created_at`.
* **Access Rules**:
  * `read`: Restricted to verified order participants (`isOrderParticipant(resource.data.order_id)`).
  * `create`: Evaluates incoming payload (`isOrderParticipant(request.resource.data.order_id)`).
  * `update`: Strictly restricted to read-receipt timestamps via affected keys whitelist (`['is_read', 'read_at', 'updated_at']`).
  * `delete`: Blocked (`allow delete: if false;`).

---

## 4. Deployed Firestore Security Ruleset

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isAuthenticated() {
      return request.auth != null;
    }

    function isShopOwner(shopId) {
      return isAuthenticated() &&
        exists(/databases/$(database)/documents/shops/$(string(shopId))) &&
        get(/databases/$(database)/documents/shops/$(string(shopId))).data.owner_id == request.auth.uid;
    }

    function isOrderParticipant(orderId) {
      let orderPath = /databases/$(database)/documents/orders/$(string(orderId));
      let orderData = exists(orderPath) ? get(orderPath).data : null;
      return isAuthenticated() && orderData != null && (
        orderData.user_id == request.auth.uid ||
        orderData.rider_id == request.auth.uid ||
        isShopOwner(orderData.shop_id)
      );
    }

    function unchanged(field) {
      return !(field in request.resource.data) || request.resource.data[field] == resource.data[field];
    }

    function orderFinancialsAndCoreUnchanged() {
      return unchanged('total_price') &&
             unchanged('subtotal') &&
             unchanged('delivery_fee') &&
             unchanged('service_fee') &&
             unchanged('payment_status') &&
             unchanged('payment_method') &&
             unchanged('user_id') &&
             unchanged('shop_id');
    }

    function riderFinancialsAndRatingsUnchanged() {
      return unchanged('total_earnings') &&
             unchanged('total_deliveries') &&
             unchanged('active_points') &&
             unchanged('rating') &&
             unchanged('verification_status');
    }

    match /{document=**} {
      allow read, write: if false;
    }

    match /shops/{shopId} {
      allow read: if true;
      allow create: if isAuthenticated() && request.resource.data.owner_id == request.auth.uid;
      allow update, delete: if isAuthenticated() && resource.data.owner_id == request.auth.uid;
    }

    match /menu_items/{itemId} {
      allow read: if true;
      allow create: if isShopOwner(request.resource.data.shop_id);
      allow update: if isShopOwner(resource.data.shop_id) && unchanged('shop_id');
      allow delete: if isShopOwner(resource.data.shop_id);
    }

    match /orders/{orderId} {
      allow read: if isAuthenticated() && (
        resource.data.user_id == request.auth.uid ||
        resource.data.rider_id == request.auth.uid ||
        resource.data.delivery_status == "finding_rider" ||
        isShopOwner(resource.data.shop_id)
      );
      allow create: if false;
      allow update: if isAuthenticated() && (
        (resource.data.user_id == request.auth.uid &&
         orderFinancialsAndCoreUnchanged() &&
         unchanged('rider_id') &&
         unchanged('delivery_status')) ||
        (isShopOwner(resource.data.shop_id) &&
         orderFinancialsAndCoreUnchanged() &&
         unchanged('rider_id'))
      );
      allow delete: if false;
    }

    match /users/{userId} {
      allow read, write: if isAuthenticated() && request.auth.uid == userId;
    }

    match /rider_profiles/{riderId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated() && (request.auth.uid == riderId || request.auth.uid == request.resource.data.id);
      allow update: if isAuthenticated() && (request.auth.uid == riderId || request.auth.uid == resource.data.id) &&
                    riderFinancialsAndRatingsUnchanged();
      allow delete: if false;
    }

    match /rider_connections/{connId} {
      allow read: if isAuthenticated() && (
        resource.data.rider_id == request.auth.uid ||
        isShopOwner(resource.data.shop_id)
      );
      allow create: if isShopOwner(request.resource.data.shop_id);
      allow update: if (isShopOwner(resource.data.shop_id) && unchanged('shop_id')) ||
        (isAuthenticated() && resource.data.rider_id == request.auth.uid &&
         unchanged('shop_id') &&
         unchanged('rider_id') &&
         request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'active_mission_id', 'updated_at']));
      allow delete: if isShopOwner(resource.data.shop_id);
    }

    match /chat_messages/{messageId} {
      allow read: if isAuthenticated() && isOrderParticipant(resource.data.order_id);
      allow create: if isAuthenticated() && isOrderParticipant(request.resource.data.order_id);
      allow update: if isAuthenticated() && isOrderParticipant(resource.data.order_id) &&
                    unchanged('order_id') &&
                    unchanged('sender_id') &&
                    unchanged('content') &&
                    request.resource.data.diff(resource.data).affectedKeys().hasOnly(['is_read', 'read_at', 'updated_at']);
      allow delete: if false;
    }

    match /shop_followers/{followId} {
      allow read: if isAuthenticated() && (
        resource.data.user_id == request.auth.uid ||
        isShopOwner(resource.data.shop_id)
      );
      allow create: if isAuthenticated() && request.resource.data.user_id == request.auth.uid;
      allow update, delete: if isAuthenticated() && resource.data.user_id == request.auth.uid;
    }

    match /payments/{paymentId} {
      allow read: if isAuthenticated() && isShopOwner(resource.data.shop_id);
      allow write: if false;
    }
  }
}
```

---

## 5. Recovery History & Resolution

During initial environment audits, the Merchant Dashboard experienced runtime permission failures (`Missing or insufficient permissions`) across `users/{uid}`, `menu_items`, and `orders`.

### Root Cause:
* **Deployment Drift**: The cloud database was enforcing an older default-deny ruleset because updated relational rules had not yet been deployed to the live named database instance (`ai-studio-localeatsvendord-a61b068b-3029-4d93-ba41-626b03a23bbe`).
* **Schema Alignment**: `menu_items` does not store `owner_id`; rules were aligned relationally to look up `shops/{shopId}.owner_id`.

### Resolution:
1. Synchronized `firestore.rules` locally with relational shop lookup helper `isShopOwner(shopId)`, order immutability guards, and participant chat scopes.
2. Successfully executed `deploy_firebase` to deploy the ruleset to the target project.
3. Verified zero permission errors across all application modules.

---

## 6. Post-Deployment Verification & Smoke Test Results

All post-deployment operations have been empirically verified with 100% pass rates:

| Verification Scope | Operation / Target Query | Result |
|---|---|---|
| **Authentication & Hydration** | Read `/users/IVWdBC0coNXJGTF9aySjnd4JGSm1` | **PASS** |
| **Shop Metadata** | Read `/shops/18` (*My-Kota*) | **PASS** |
| **Menu Catalog Query** | `where("shop_id", "in", [18, "18"])` | **PASS** (1 item retrieved) |
| **Menu Realtime Listener** | `onSnapshot(menu_items_18)` | **PASS** (Connected & live) |
| **Orders Query** | `where("shop_id", "in", [18, "18"])` | **PASS** (Accepted by rules) |
| **Rider Profiles List** | `where("id", "in", riderIds)` | **PASS** |
| **Rider Connections** | `where("shop_id", "==", 18)` | **PASS** |
| **Chat Messages** | `where("order_id", "==", orderId)` | **PASS** |
| **Menu Item Mutation** | Toggle `is_available` & restore | **PASS** |
| **Order Workflow Transition** | Kitchen status update with financial fields locked | **PASS** |
| **Chat Send Mutation** | Append message with `order_id` & `sender_type` | **PASS** |
| **Security Negative Tests** | Direct `/orders` create blocked; price change blocked | **PASS** (Correctly denied) |
| **Production Build** | `npm run build` | **PASS** (0 errors) |

---

## 7. Known Non-Blocking Environmental & Architectural Notices

1. **Rider Profiles Authenticated-Read Architecture (Known Trade-Off)**:
   * *Status*: Working by design for current UI.
   * *Context*: `match /rider_profiles/{riderId}` permits authenticated reads (`allow read: if isAuthenticated();`) so the Merchant Dashboard can perform multi-ID `IN` queries for live driver telemetry without requiring cross-collection rules joins.
2. **Development Sandbox HMR Notices**:
   * *Status*: Informational only.
   * *Context*: `DISABLE_HMR=true` is standard in the development container, resulting in benign `[vite] failed to connect to websocket` console logs that do not affect runtime behavior or production builds.
3. **Screen Wake Lock API Policy**:
   * *Status*: Environmental browser feature.
   * *Context*: Kitchen display wake lock gracefully handles unsupported or un-permissioned browser environments without blocking dashboard operations.

---

## 8. Modular Directory Map

```
src/
├── main.tsx                           # Application entry point
├── App.tsx                            # Root application view orchestrator & layout dispatcher
├── types.ts                           # Global TypeScript types (Shop, MenuItem, Order, Rider, etc.)
├── constants.ts                       # System constants, fallback shops & fallback menu items
│
├── components/                        # Modular UI Views & Feature Panels
│   ├── DashboardOverview.tsx          # Real-time metrics, active orders feed & revenue summary
│   ├── OrdersManagement.tsx           # Order kanban/table, order status workflow & receipt printing
│   ├── MenuManagement.tsx             # Menu catalog, pricing, category filters & image uploads
│   ├── RiderManagement.tsx            # Nearby rider pairing ciphers & active dispatch tracker
│   ├── ShopProfile.tsx                # Storefront hours, operational toggles, trust badges & GPS
│   ├── Coupons.tsx                    # Promotion builder, discount codes & campaign schedules
│   ├── Marketing.tsx                  # Promotional campaigns & customer reach tools
│   ├── Insights.tsx                   # Business intelligence, peak hours & conversion charts
│   ├── PaymentHistory.tsx             # Payout statements, transaction history & bank details
│   ├── SignIn.tsx                     # Authentication sign-in with email/password & Google
│   ├── SignUp.tsx                     # Vendor registration with password strength validation
│   ├── VerificationPending.tsx        # OTP code verification & email confirmation workflow
│   ├── EditProfile.tsx                # Merchant profile editor with coordinates picker
│   ├── NotificationCenterSidePanel.tsx# Slide-over real-time alert notifications & inventory warnings
│   ├── ShopDiagnosticPanel.tsx        # System diagnostics, cache inspection & sync status
│   ├── DiagnosticUtilityModal.tsx     # Hardware and database debug suite
│   ├── LegalDocsModal.tsx             # Terms of service, privacy policy & merchant agreement
│   ├── OnboardingTour.tsx             # Interactive guided walkthrough for new vendors
│   ├── ConnectivityMonitor.tsx        # Live internet connectivity & offline warning banner
│   ├── LeafletMap.tsx                 # Interactive GPS map for shop & customer coordinates
│   ├── LocationSyncIndicator.tsx      # GPS sync state badge with precision indicator
│   ├── LocalEatsLogo.tsx              # Vector branded logo
│   ├── LanguageSwitcher.tsx           # Multilingual localization switcher
│   ├── ErrorBoundary.tsx              # Top-level React error boundary with safe interactive recovery UI
│   └── ui/                            # Shared reusable primitives
│       ├── ConfirmModal.tsx           # Generic confirmation dialog
│       ├── SavingOverlay.tsx          # Non-blocking loading state overlay
│       ├── FirebaseInitializingOverlay.tsx # Auth & sync bootstrap spinner
│       └── Skeleton.tsx               # Shimmer loading skeletons & DashboardSkeleton layout
│
├── hooks/                             # Custom React State & Business Logic Hooks
│   ├── useKitchenAlerter.ts           # Web Audio API kitchen bell and siren generator
│   ├── useAuthGuard.ts                # Session state validator & token refresher
│   ├── useOrderWorkflow.ts            # Order transition state machine
│   ├── useShopLocation.ts             # Browser Geolocation & reverse geocoding manager
│   ├── useAppNavigation.ts            # View routing, tab switching & query parameter sync
│   ├── useAppInitializer.ts           # Initial auth bootstrap & local cache rehydration
│   └── usePushNotifications.ts        # Browser Push API & permission coordinator
│
├── utils/                             # Pure Utility Functions & Helpers
│   ├── availabilityChecker.ts         # Shop operational schedule & automatic open/close calculator
│   ├── storageCleanup.ts              # LocalStorage cache sanitizer & migration guard
│   ├── timeSync.ts                    # Network NTP time synchronization helper
│   ├── escPosEngine.ts                # ESC/POS thermal printer byte stream generator (Bluetooth & USB)
│   ├── errorHandler.ts                # Centralized error mapping & auth validation formatters
│   ├── shopOwnership.ts               # Multi-vendor ownership matcher & resilient shop fetcher
│   ├── fetchWithRetry.ts              # Resilient fetch wrapper with automatic token refresh
│   └── sentry.ts                      # Error monitoring and telemetry handler
│
└── lib/
    ├── firebase.ts                    # Production Firebase Auth, Firestore real-time queries & storage
    └── supabase.ts                    # Firestore Compatibility Bridge adapting query chaining
```

---

## 9. Order-Integrity Safety Branch — 2026-09-05

Status: **local safety work only; not committed, pushed, merged, deployed, or applied to production data.**

Repository hygiene: the broad `20260905000000_order_integrity_foundation.sql` reference is preserved byte-for-byte under `supabase/archived-migrations/`, outside the active Supabase migration directory. It remains intentionally unapplied; the API contract test reads the archived reference.

Rider Phase 1 integration branch: Rider profile, availability, merchant pairing-code, and connection-decision endpoints use Firebase-authenticated LocalEats API routes backed by Supabase. The Rider access and pairing migrations are retained as historical source; this integration does not execute SQL or add Rider Pool mission dispatch.

The applied order-shop-ID and Rider Phase 1 migrations are represented in `supabase/migrations` under their recorded live migration versions. Their SQL bodies match the read-only live evidence (byte-for-byte for the copied files, or after LF normalization for Rider Pool verification). Phase 4G admin approval objects were verified equivalent in the live database, but version `20260902234040` is absent from Supabase migration history; its unchanged SQL is archived outside active migrations to prevent accidental replay. The PostGIS `spatial_ref_sys` privilege lockdown is intentionally unapplied and archived outside active migrations so it cannot be silently bundled with Rider Phase 1; it requires a separately approved future security migration rollout. No SQL was executed and no migration-history repair was performed for this repository-only isolation.

New Rider profiles begin pending and offline; only platform-approved Riders may go online, while turning offline remains available. Authenticated active super-admin API routes list, inspect, and transition Rider verification, with approved-Rider demotion blocked until an atomic guard exists. Rider verification migration SQL is retained as historical source, not executed by this integration.

All `/api/v1` responses use `Cache-Control: no-store`, and Express ETag generation is disabled to prevent conditional requests from replacing authenticated JSON responses with empty `304` responses.

- Merchant order loading and state transitions use the authenticated LocalEats API. Cached/browser state may improve display, but it cannot confirm or manufacture a database mutation.
- The merchant accepts a new order into `preparing`, then marks it `ready_for_pickup`. For delivery orders, that ready action starts `finding_rider`; checkout does not request a rider.
- Cash delivery orders remain eligible for rider discovery and claiming. Payment method is not used to exclude them.
- Rider available, active, historical, and individual assigned-order reads are served through authenticated API routes. Failure returns an empty/error state instead of a fabricated delivery or history item.
- The rider API registers the static `/available` route before `/:id` and uses explicit response allowlists: unclaimed jobs omit exact customer contact/location and internal security data, while assigned-job responses add only the operational delivery fields needed by the assigned rider.
- Authenticated customers can request a read-only authoritative quote at `POST /api/v1/orders/quote`. Quote and order creation share the same shop, menu, service-radius, payment, and pricing validation path; quoting creates no order and generates no delivery proof.
- The staged Task 1B database contract standardizes order and rider-connection shop IDs as required text foreign keys, maps Firebase riders through a required unique `firebase_uid`, and defaults new rider profiles and merchant-rider connections to `pending`. Browser roles have no direct authority over orders or rider authority tables; the LocalEats API service role is the sole staged access path.
- Rider claims remain atomic and require an online approved rider plus an explicitly `approved` merchant connection. Legacy `active` connection state no longer grants claim authority.
- Delivery completion uses separate PIN/QR proof kinds. Invalid PIN attempts persist in the order row, lock after five failures for 15 minutes, and reset with both proof hashes after success. Completion increments factual delivery count once but does not award earnings, points, or create a cash-settlement rule.
- Completed or cancelled customer orders no longer return regenerated active delivery confirmation credentials.
- Unsupported manual rider assignment/release paths fail closed until matching server-authoritative endpoints exist.
- The corresponding API validates the canonical lifecycle and shop ownership server-side. Rider claiming and completion use staged atomic Supabase RPCs.
- Required Supabase schema/RPC changes are staged under `supabase/migrations` but have not been applied. A staging database and end-to-end customer → merchant → rider test are required before release.
- The existing Settings UX branch remains separate and preserved. Merchant raw-card/CVV cleanup is being performed on a dedicated branch based on that Settings work, not in this order-integrity branch.

## 11. Public Catalog API (Catalog-01)
- public read-only catalog API exists
- endpoints:
  GET /api/v1/catalog/shops
  GET /api/v1/catalog/shops/:shopId
  GET /api/v1/catalog/shops/:shopId/menu
- Supabase is authoritative
- only approved + unarchived shops are public
- approved inactive shops remain visible as offline
- orderability is still protected by existing approved + is_active server checks
- catalog API does not read Firestore
- no live migration was required

## Customer API read/quote compatibility — 2026-10-28
The isolated integration/customer-api-read-compat branch starts at API main 09be52aa189fe933dae418615409bca13225c422. It adds tested 4 km pickup catalog reads and Firebase-authenticated pickup-v1 quotes with integer minor totals and the existing canonical fingerprint. The quote repository exposes only reads and requires no pickup SQL. Canonical www.localeatssa.co.za CORS is exact; malformed/lookalike origins receive 403. New API order creation, generic/legacy order mutations, payment and collection are explicitly gated before persistence. Historical reads and baseline legacy delivery/Rider continuation remain; explicit collection records cannot enter legacy transitions. No Rider source, migration, Dashboard UI or data changes are included.
TypeScript and 48 tests pass, including mounted authenticated quote tests using test-process-only provider substitution and zero persistence calls. Preview deployment is authorized; Production merge/deployment and Customer Production URL application remain separate owner actions. docs/CUSTOMER_API_COMPATIBILITY_CUTOVER.md records the precise variable value, cutover dependencies, shared-repository auto-deploy risk and rollback that retains write denial. Do not roll back to an API that silently re-enables creation. No SQL, Firebase deployment, paid service or Production setting change occurred.


## Owner-authorized Customer-first Production read release — 2026-10-28
The owner approved the reviewed API compatibility and original Customer integration for Production read/quote release only. Configuration-only main exclusions protect the shared-repository Merchant Dashboard: root vercel.json main=false; localeats-api/vercel.json main=true. Merchant application/Rider source remains unchanged. Production order/payment/collection writes remain gated. Record deployed revisions and verify Production contracts before Customer cutover; no SQL or Firebase deployment is included.


## Original Merchant pickup integration — 2026-10-29
Owner-authorized integration/merchant-original-ui-pickup starts at main b2a018f99a328c2cfd84c734880a047ab8d03e8d. The original App.tsx entry, SignIn component, navigation, branding, management screens and printing are retained. No PickupMerchantApp entry is introduced. MerchantApi validates returned shop owner_id against the current real Firebase UID, maps only explicit persisted collection records as pickup, and rejects malformed pickup payment/revision/state rather than treating them as pending. Pickup order rows come from API reads; browser caches/Firestore merges do not establish pickup authority.
Existing order-card and table layouts show API items/contact/status with independent payment labels. Canonical preparing/ready_for_pickup/collected map to existing display statuses while preserving pickup_status for commands. Accept means Preparing; Ready is separate; actual cash/card-machine payment and actual handover/Collected remain separate commands. The tested command builder carries command_id and expected_revision and rejects terminal/unknown/invalid transitions, unpaid collection and unconfirmed handover. All pickup mutations are hard-disabled before transport, with no environment-variable bypass; existing pickup legacy buttons are disabled, and the original Rider action handlers reject pickup. Historical delivery source/records and printing remain. Legacy direct Firestore/order-bridge writes return explicit errors, while shop/menu management methods stay unchanged.
Preview does not automatically toggle live shop availability based on operating hours. No live business mutation, SQL, Firebase deployment, Rider source change or Production deployment is authorized. Root Vercel config enables only this Merchant integration branch and preserves main=false; API subdirectory explicitly excludes this branch. Merchant Preview alone is deployed. It uses the existing pickup API Preview URL in a branch-only public API URL setting and the already-allowed Merchant Preview alias; no API/Customer/Production setting change is required.
Validation: seven focused tests cover UID/shop authorization, API-only pickup classification, malformed/missing-schema failure, canonical transitions/revisions, independent payment/handover, terminal guards and no transport/success while disabled. Full Merchant TypeScript retains baseline diagnostics; scoped validation compares changed sources against current-main diagnostics rather than claiming an unrelated repository-wide cleanup. Build/runtime evidence is reported at completion. No live pickup order is fabricated to populate an empty UI.

Final local validation: seven focused tests pass; Vite production build passes. Existing unresolved assets/map-bg.png, large-bundle and qrcode mixed-import warnings remain. TypeScript baseline/current are both 62 diagnostics with zero new diagnostics under an in-memory current-main comparison. This is not a claim that full repository TypeScript is clean. Original entry/SignIn/styles/RiderManagement and API implementation/migrations match main.

### Merchant menu, availability and payment corrections (2026-10-29)
- Original Menu Management and overview now load the signed-in API-owned shop menu through the catalog API, with validated prices/shop IDs and duplicate-ID protection. No Firestore/cache menu fallback is displayed.
- Menu editing/import remains explicitly unavailable until an authoritative merchant write contract exists; no optimistic price/availability success is allowed.
- Shop availability is labelled separately from disabled pickup checkout. Setup hours use the API shop hours; missing timestamps no longer imply offline status.
- Paid badges require explicit payment_status, including historical orders. Payment method or completion alone never establishes payment.
- No schema, business records, Rider implementation, or Production settings changed.

### Merchant Production release boundary (2026-10-29)
- Merchant main deployment enabled; API main automatic deployment disabled to retain the existing API compatibility deployment and write gates. API application source is unchanged.
- Merchant Production uses https://localeats-api.vercel.app; Preview overrides remain separate. Pickup mutations remain blocked.

## Pickup activation preparation — 2026-10-29
Reuses the reviewed launch SQL/RPC implementation on activation/pickup-workflow while preserving original Merchant App and Rider source. API PICKUP_WRITES_ENABLED must equal true; absent/false remains denied. Merchant VITE_PICKUP_ORDERING_ENABLED must equal true at build time; otherwise original block remains. Merchant commands preserve UID/order-scoped unresolved commands for exact replay, including after state refresh. Actual payment and handover require separate confirmations. Ready events persist independently of request-driven best-effort FCM. No Production SQL, settings, records, main push or deployment authorized in this preparation. See docs/PICKUP_ACTIVATION_REVIEW.md for test evidence, rollback and remaining gates.

## My-Kota controlled activation allowlist — 2026-10-29
API-only default-deny control requires exact PICKUP_WRITES_ENABLED=true and a valid, explicitly configured server-only PICKUP_TEST_CUSTOMER_UID. Only shop-my-kota-ivory-park is permitted. No real customer identity is embedded, guessed, printed or derived from shop ownership. Creation checks authenticated UID; all pickup lifecycle commands check persisted order shop/customer; existing Firebase, merchant ownership, revision, consent/pricing and transactional RPC checks remain. Wrong shop/customer, missing configuration and disabled global switch stop before persistence. Financial/reject commands also preflight merchant ownership. Reads and historical Rider routes remain unchanged. Nine affected mocked tests and API TypeScript build pass. Fixture identity exists only in tests; no migration or real order/payment test was run. Production remains disabled and unchanged.


## Zero-fee pickup pricing review — 2026-10-30
Focused fix/pickup-zero-fee removes the pickup service fee from shared authoritative server pricing; delivery retains its existing fee. Authenticated read quotes and creation consent use the same zero-fee pickup snapshot, menu IDs/prices, quantities and totals. No VAT uplift or client discounts are accepted. Existing promotion rejection, immutable replay, cross-customer isolation, My-Kota allowlist, ownership, revisions and independent payment/handover facts remain. Merchant original order controls now show persisted payable total and actual service_fee, including honest unknown/historical nonzero values without rewriting orders.
Installed pickup_create_order also enforced R2.50. A separate supabase/drafts/pickup_zero_fee.sql review draft changes only that creation RPC's fee assignment to zero, retaining identity, grants, transaction locking, replay, price consent and events. It refuses function-body drift. The original applied foundation SQL/checksum is untouched; no Production SQL or writes are authorized by this branch. See docs/PICKUP_ZERO_FEE_REVIEW.md for cutover and validation. Automatic deployments of this focused branch are excluded for all affected projects; explicit Previews only.


## Authoritative Merchant availability review — 2026-10-31
fix/merchant-authoritative-availability replaces direct Firestore/local availability authority with Firebase-authenticated API commands and server ownership/revision checks. New additive merchant_availability.sql is a review-only draft: two shop fields, SAST effective-availability view/functions and a row-locking collection insert guard. Expiring outside-hours openings require confirmation and last one hour; manual close wins; no scheduler is needed. Merchant, discovery, quote and creation use the same Postgres calculation. Legacy auto-schedule writes are removed, local overrides ignored and UI success requires confirmed persistence. MERCHANT_AVAILABILITY_WRITES_ENABLED defaults false independently of the disabled Production pickup gate. Original Merchant layout/Rider source preserved. See docs/MERCHANT_AVAILABILITY_REVIEW.md for dependencies, validation, Preview schema limitation and Production approvals/rollback. No live SQL/data changes are authorized.

## Merchant Codex pickup-only release skill — 2026-11-05

Added the instructions-only repo skill `.agents/skills/localeats-merchant-pickup/SKILL.md` and a current pickup safety policy in `AGENTS.md`. The skill guides read-only/isolated checks of authenticated merchant ownership and shop approval, Storefront/Settings navigation, shop/menu availability, pickup order transitions, authoritative pay-at-shop confirmation, handover, notification trust, cache freshness, and performance without changing existing UI/UX. It points to `test:merchant-pickup`, `lint`, and `build` scripts and requires reporting tests actually run. Historic Rider and delivery workflows remain outside the release scope. Documentation-only change; no code behavior, feature flags, database writes, SQL, Production deployment, live orders or merging authorized by this skill.


## Pickup release regression pin — 2026-11-05

The PostgreSQL integration workflow tests the Customer adapter from reviewed main commit 8ba6129173eb628d629f9696d3eb84c0e24e9bfe. All identities and order data remain in the disposable CI fixture.

## Pickup instructions and item amounts — 2026-11-05
The customer adapter sends trimmed special instructions as supported item notes. Different requests for the same menu item consolidate into one server line with quantity labels, without client prices; combined notes over 500 characters and aggregate quantity over 20 fail before quote. The picker limits notes to 500 characters and quantity to 20, matching the existing API and SQL. Merchant mapping preserves authoritative unit/line amounts and named instructions; kitchen cards and acceptance show instructions, item rows show line amounts, and HTML receipt notes are escaped. No database migration or production activation is included.

## Merchant pickup command recovery — 2026-11-06
The merchant command adapter has a 15-second deadline covering Firebase token refresh, request and response parsing. Timeouts keep the exact account/order-scoped command for Retry previous action; late responses cannot clear it. Duplicate retries share in-flight work, and account/storage changes prevent applying a response. Success requires a receipt matching command ID, actor, order, action kind and original revision; replay can return a later valid order state. The API exposes only those saved event facts, without command hashes or event details.
Rollout: deploy the receipt-producing API before using the new Dashboard. An older API response without a receipt remains unconfirmed and keeps recovery available. Production ordering flags remain off; this change activates no SQL, security, payment, rider or order features. Synthetic browser verification includes deliberately dropping an acceptance response and replaying the exact command through local PostgreSQL with real staging Firebase authentication.

## Merchant pickup Home — 2026-11-06
Home uses persisted collection orders from the current API-verified shop. It shows pay-at-shop and confirmed Ready counts, not platform payouts or rider availability. The unsupported bank-link/POS prototypes (including raw card-number entry and fixed-price synthetic writes) are removed from Home. Legacy delivery analytics/components remain retained but unmounted; Home no longer subscribes to rider connections. Setup checks cover shop, hours and menu. Advanced figures are labelled order value, not revenue; invented preparation time is replaced by the actual kitchen queue.
The initial verified shop scope now loads the authoritative menu. Reads have a 15-second deadline and request-generation guard; scope changes invalidate obsolete replies. Same-shop verified menu facts stay visible during refresh. Unread/failed menu counts show Loading/Unavailable with Retry, not zero. Unverified/failed order reads show recovery instead of empty queues; summaries/export require fresh order state. Weekly CSV includes payment status and quotes/neutralizes spreadsheet formulas. Production ordering/availability activation flags, schema, security rules, billing and payment facts are unchanged.

Background shop revalidation retains the approved same-account display while the authenticated read is in flight, with a 15-second deadline. Initial/cross-account verification still waits. Missing/unapproved/failed ownership locks the dashboard; obsolete generation/identity responses cannot reset a newer account. Auth callbacks check the current Firebase identity before and after asynchronous work. Actual-callback regressions cover delayed account formatting, old lookup failures, obsolete sign-out events and failed current revalidation. Home day counts/charts/report filenames use the South African shop date.

## Cross-app pickup-only Super Admin Rider gate — 2026-11-07

Review-only API branch: after verified Firebase authentication and active `admin_users.super_admin` authorization, Rider verification PATCH is **strictly OFF by default** unless the server-only `ADMIN_RIDER_VERIFICATION_WRITES_ENABLED` setting is exactly `true`. When disabled it returns 503 `RIDER_VERIFICATION_COMING_SOON` before any Rider profile query or update, while preserving read-only admin Rider GET routes for later governance. Existing approved Rider demotion protections and ordinary synthetic status transition tests stay in place. This coordinates with Super-LocalAdmin draft PR #2, which locks its Rider UI but preserves Shop Review. The exact behavior and outstanding live security gates are documented in `docs/ADMIN_RIDER_VERIFICATION_PICKUP_ONLY_GATE_20261107.md`. No Production flag, API deployment, database, real Rider state, orders, payment, delivery or subscription was changed.

## Controlled pickup quote eligibility
The quote response adds can_submit for the verified customer and requested shop, based on the existing pilot gate. Prices remain available while submission is disabled. Clients treat a missing or false result as quote-only. The create route independently rechecks all authorization and pricing.

## Merchant Firestore signup metadata
Merchant signup saves contact fields without a role. Session formatting and legacy cache hydration project only contact and display preferences. Shop ownership and administrator authority continue to come from verified API records.

## L1C-3 — Merchant Orders queue-first design and incoming order simulator (Preview review only, 2026-11-10)

- The owner highlighted excessive vertical space above the Orders queue, unnecessary duplicate status filters, and clutter from nonessential toolbar/settings controls. The existing Orders screen now shows the active queue closer to the top; it keeps Refresh visible, removes the duplicate status dropdown, moves secondary exports and Clear All to **More tools**, and collapses notification settings/order limit. Original Merchant UI palette, navigation, historical records, pickup forms and underlying actions stay unchanged.
- **Incoming fake-order test flow**, NOT real order creation: a small **Simulate order** button next to Active Queue/search creates a fictional pickup order after a short browser-only delay, displays a visible TEST ONLY badge, and places the fake card inside the existing Kanban columns. The same `PickupOrderActions` buttons are reused, but their simulated callback never calls `MerchantApi`. **Accept → Preparing → Mark Ready → Confirm fake cash/card payment → Simulate handover/Collected**, plus Reject, all update React memory only; fake orders move across the New, Preparing, Ready and Fulfilled columns. Local toast/chime simulate arrival; no Firebase/FCM notification, payment, transport, printing, logs with PII, data writes, or order submission is sent. **Clear tests** or refreshing the page discards the simulation.
- Fake objects NEVER merge into the authoritative `orders` input, `displayedOrders`, real order counts, exports, analytics, chat or backend subscriptions; `src/components/PreviewFakeOrders.tsx` holds the fake state, `src/services/merchantPreviewSimulator.ts` holds the fail-closed Preview gate. The real pickup controller in `src/components/PickupOrderActions.tsx` is unchanged for real orders, and the simulator explicitly avoids pending-command reads and the real "merchant-pickup-order-confirmed" event for fake records.
- Simulator visible only with **`VITE_MERCHANT_PREVIEW_READ_ONLY=true` AND `VITE_MERCHANT_FAKE_ORDERS_ENABLED=true` AND `VITE_PICKUP_ORDERING_ENABLED!=true`** on the exact no-write Merchant Vercel Preview hostname. Current branch-scoped Vercel Preview keeps API `LOCALEATS_PREVIEW_READ_ONLY=true` and `PICKUP_WRITES_ENABLED=false`; payment and pickup activation are disabled. Clear All real orders disabled in read-only Preview.
- The new feature is a **UI/UX simulation** and does not prove real notifications, actual order acceptance persistence, financial correctness, cross-device data sync, or production launch readiness. GitHub regression/static checks, Merchant/API CI, Preview build and owner visual/interaction review are required. PR #134 stays draft; no Production merge or server/database changes authorized without separate approval.

## L1C-3 Orders high-volume queue-first UI — Owner screenshot follow-up (Preview-only, 2026-11-10)

Owner inspection showed that the old fixed 400px four-column board overlaps on typical desktop widths, fake test cards were clipped on a 360px Galaxy screen behind the bottom navigation, settings and duplicate filters displaced the order queue, and heavy simulation triggered Chrome INP warnings. The old status overview competed with the queue, while displaying large numbers of orders created too many DOM cards.

New `src/components/OrdersFocusedWorkspace.tsx` is a controlled **read-only Preview-only alternative** to the original Merchant Orders JSX; the original layout remains in code and is the Production fallback. Opt-in requires `VITE_MERCHANT_ORDERS_FOCUSED_UI=true` and the already-established `isMerchantPreviewSimulatorEnabled()` guard (read-only preview, fake feature enabled, pickup ordering OFF, exact Vercel hostname). It is not present in Production by default.

The focused layout uses a compact Orders header, Current/History switch, status selection, search, sorting and bounded **12-card pagination**, with a responsive **one-column mobile / two-column wide-desktop** grid. All cards use intrinsic width and no 400px fixed columns; mobile adds safe bottom padding. Less-frequent exports, sound settings, kitchen mode, order limit and destructive reset live in Tools. Summary counts explicitly separate real from fictional orders. Real pickup orders retain their existing `PickupOrderActions` component and optional original full order detail view; the existing customer/shop/API-authenticated order inputs remain unchanged. History retains date filtering.

The small **Simulate order** button produces one ephemeral fake pickup arrival, with real pickup action UI but local-only state machine and no API, payment, push, printer, order list write or history persistence. **Tools → Test busy queue** injects 24 clearly marked fake orders, bounded to 60 browser-memory objects. Fake entries are discriminated from real entries in view-only presentation and can never flow into the authoritative real `orders`, CSV/JSON exports or order-derived financial numbers. Refresh removes all fake entries. The visible list is page-bounded to 12 even with many fake orders. This is a simulated UI stress workflow, *not* a measured INP performance pass, nor verification of server-side pickup correctness.

Required before any release: all GitHub CI checks, Vercel Preview build, manual mobile + desktop verification of no clipping, scrolling, action buttons and high-volume pagination, then separate explicit owner approval for any eventual Production change. PR #134 remains draft. No production, database, real-order or payment activation is authorized.

## L1C-3 — Owner-selected Orders presentation styles from two uploaded HTML references (2026-11-10)

The owner supplied two complete HTML/CSS visual references for Merchant Orders and explicitly asked to let **each shop owner choose** their preferred visual style. Reference 1 informed **Style A — Expediter**: spacious differentiated Kanban lanes, roomy tickets and a prominent operational hierarchy. Reference 2 informed **Style B — Compact**: smaller tickets, denser headings, restrained surfaces and reduced whitespace. Both reuse the current LocalEats navigation and orange brand styling; they are not deployed as standalone HTML apps or imported wholesale.

The controlled implementation lives in `src/components/OrdersStyleBoard.tsx` and the style switch in `src/components/OrdersFocusedWorkspace.tsx`. Style is saved as only the enum `expediter` or `compact` in browser localStorage **under a key scoped to the verified current shop ID**; no fake orders, customer records, identities or payments are stored. Selection can be changed immediately from the Orders screen. This is a local browser preference, not yet a synchronized server-side merchant setting.

Both styles share the same validated actual data and the exact same no-write simulation callbacks, status transitions and real pickup action component. They use 1 visible stage on mobile (mobile stage tabs), up to 2 lanes at tablet width and 4 responsive lanes at extra-wide desktop. No fixed 400px cards. Each lane displays at most 6 tickets at once with explicit **Show 6 more**; the fake-order stress action still generates 24, capped at 60 local-only records. Secondary tools remain tucked away. Real and fake lane counts stay independently labelled; all real order APIs and exports stay authoritative.

The supplied reference HTML contained **unverified** claims about enabled online/EFT payments, live checkout, webhooks/POS links, live station connectivity and delivery/rider handoff, plus bulk Accept All controls. None are enabled or copied into working LocalEats. Current pilot remains **pickup/pay at shop only**, with actual order/payment changes OFF. Fictitious test tickets remain amber-dashed and clearly marked TEST ONLY. Original Merchant Orders view remains as a fallback because the new layouts require a branch-scoped Preview feature flag and `isMerchantPreviewSimulatorEnabled()`; no Production merge or activation occurred.

Owner visual and functional acceptance across styles, mobile/desktop and 24-order stress test is pending. CI/build passing alone is not evidence of satisfactory accessibility or actual browser responsiveness; verify before any approval. PR #134 remains draft.

## L1C-3 ticket visual polish and interaction scheduling — owner feedback (2026-11-10)

The owner compared a typography/CTA reference screenshot with the earlier fake-order board screenshot and requested approximately 55% shorter test tickets, clearer LocalEats brand colours, side-by-side **Accept** and secondary icon-only **Reject**, and investigation of Chrome's 232 ms INP warning.

The new Preview-only ticket design uses dark, high-contrast Plus Jakarta Sans-style headings, a single item/price/payment summary, a concise visible amber **FAKE · TEST ONLY** badge, and shared real pickup-action controls. Repeated per-ticket nonfunctional legal/test paragraphs are removed; a single screen-level explanation and prominent fake badge remain. Accept & Prep is orange and fills the main row; Reject is a 44px neutral icon button with an accessible label and unchanged required reason prompt. Mark Ready uses green. Payment and collection confirmations retain their explicit separate checks. Both merchant-selectable Expediter and Compact styles use the same state machine and guard.

`PreviewFakeOrderCard` now uses `React.memo`. The fake action callback is stabilized with `useCallback`; updates to the purely fictional React ticket list are scheduled with `startTransition`. These can reduce unnecessary rerenders for unchanged orders, but **they do not mathematically guarantee an INP improvement or establish a measured 232 ms fix**. Verify Chrome interactions and card heights at 360px/desktop in the new Preview, particularly with 24 and 60 simulated tickets. The previously stated 55% height goal is a target, not yet a measured result.

These changes do not activate Production, payments, real pickup, delivery, backend calls, or notifications. The guarded Preview-only branch and draft PR #134 remain unchanged in safety scope. Owner must review before any merge.

## L1C-3 customer preparation notes — visible on every ticket (Preview-only, 2026-11-10)

Owner requested support for a customer instruction such as "No atchar" on a kota. The pre-existing `Order` type already supports `notes` and the pickup mapping `mapApiOrder` combines per-item notes with order-level notes. Earlier Merchant Orders views hid some notes behind a separate details toggle, making it easy to miss critical preparation instructions. New `src/components/OrderCustomerNote.tsx` displays an easy-to-read amber **Special request** panel on both real and clearly marked fake tickets, between the item summary and the **Accept & Prep / Reject** controls. The instruction remains visible as the order changes stages; it is not clipped, treated as a paid modifier, or silently truncated. Existing API-mapped combined notes are preferred, falling back to per-item notes when `order.notes` is absent, without duplicating instructions.

The first and every fourth synthetic order includes a fake "No atchar" note for manual rehearsal. No customer/order note is sent to the backend, stored separately, or logged by the fake-order simulator. Both selectable Orders styles reuse the same note component. This is strictly a ticket-display change; it does not prove the customer checkout's notes input is end-to-end connected or that a merchant fulfilled instructions correctly. In the later real pilot, notes must be server-validated, presented before acceptance, and confirmed with the shop when requests cannot be met.

Still gated to the branch-specific read-only Merchant Preview, with draft PR #134 and no Production/database/payment/live-order activation.

## L1C-3 pre-merge cleanup and controlled Production presentation (2026-11-10)

An exact-source release audit found three issues in the approved Preview work: the new layout depended on the Preview-only fake-order guard so merging by itself would not expose the merchant's layout choice on the real domain; the new ticket History view displayed no more than 24 records; and opening full real-order details could duplicate pickup action buttons. These were fixed on draft PR #134 before release.

The display feature is now separated from fake-order testing. `isMerchantOrdersFocusedEnabled()` enables the selected Expediter / Compact presentation on the **exact, owner-approved live host `dashboard.localeatssa.co.za`** only while `VITE_PICKUP_ORDERING_ENABLED` is not `true`. In isolated Vercel Preview it requires the existing `VITE_MERCHANT_ORDERS_FOCUSED_UI` flag AND the strict `isMerchantPreviewSimulatorEnabled()` guard; no other domains silently opt in. This changes **presentation only** and is not permission to activate actual checkout, server commands, database migrations or payments.

The fake-order sample controls, synthetic 24-order stress action, fake-only status banner, and simulator footers remain restricted to the original no-write Preview host. The new live focused workspace does not surface the destructive bulk **Clear all real orders** action; existing signed-in shop ownership and actual pickup write gates remain authoritative. The focused History now reveals older records in explicit 24-record increments, and expanded real tickets hide the summary pickup actions to avoid duplicate confirmations while showing the existing full details view. A real customer note remains visible above the primary Accept control.

Review limitations: the production-safe rendering branch, 24+ order history and screen-reader/keyboard usability still need verification on the production domain after GitHub/Vercel checks. The existing Preview owner's approval applies to the broad visual design, not a claim that live checkout, cross-device sync or browser INP has been validated. No Production activation or GitHub merge occurs until release checks are satisfied.

## L1C-4 — Destination-page icon attention, verified events only (2026-11-10)

Owner requested that **the icon for the page owning a newly arrived notification wiggle**, including Orders when a new order arrives, Menu for menu alerts, and corresponding icons for other verified categories (Riders, Marketing, Payments, Settings).

The new `usePageNotificationAttention` hook compares **successive, server-verified, same-shop snapshots**, using order IDs for newly pending orders and item IDs for newly low-stock menu items. The first successful read establishes a baseline, so merely opening/refreshing the Dashboard does not manufacture a "new" alert. Scope is keyed to the authenticated shop; changing shops clears previous seen IDs and cancels animations. Stale/unverified/failed reads cannot trigger animations. No order, payment, menu or notification write is performed. The dedicated topic router maps `new_order → orders`, `inventory_low → menu`, and gives typed destinations for future authenticated rider/marketing/payment/settings notice events; **those future notice feeds are not claimed to exist yet**.

Desktop nav icons, mobile primary tab icons, secondary icons in the mobile More sheet, and mobile More itself (when a secondary page is involved) display a brief double-wiggle and retain ordinary unread/order/low-stock badges. Movement ends after about 1.1 seconds or when the owner navigates to the page, and is suppressed for `prefers-reduced-motion: reduce`. Do not shake the whole toolbar or animate infinitely. Merely opening a page does not mark orders read or change the backend.

The Notification Center's preview-only panel offers **Shake Orders / Menu / Riders / Marketing / Payments / Settings** controls for manual UX inspection without requiring actual orders or creating notifications. The buttons are gated behind the existing `isMerchantPreviewSimulatorEnabled()` check (exact isolated no-write Preview hostname, read-only build flags and pickup ordering OFF). Fake order examples do not enter the authoritative Orders data stream, so they do not trigger false real-order shakes. Unverified/fabricated "system: live rider" announcements and fake relative timestamps have been removed from Notification Center; verified active orders and low inventory remain.

Mandatory release checks: CI/build and manual mobile/desktop Preview UX, keyboard and reduced-motion tests, plus specific new-order/menu-change tests when real staging sources are activated. No merge to main or Production activation by this change; draft PR #134 remains subject to separate final sign-off.

## Merchant Payments P3.1 — Clarity & Financial Trust (Preview only, 2026-11-10)

### Existing defects fixed
- The former `PaymentHistory.tsx` displayed **COD Cash Reconciliation**, courier cash handovers, payment vouchers and "Settled & Cleared" financial claims as though they were authoritative. It allowed `Mark Settled` to mutate an order ID list in browser `localStorage`; that action never called the LocalEats API or posted a verified ledger event. Reopening the browser could therefore display invented settlement claims.
- The "Financial & COD Reconciliation" PDF imported the locally fabricated settled flags and assigned courier handover labels and values without a trustworthy settlement ledger. The financial export and its status claims have been removed, not replaced by another unofficial receipt.
- The page fetched `supabase.from("payments").select("*").eq("shop_id", shopId)` directly from the browser despite the API-only architecture. This direct client payment-table read has been removed in P3.1. **No new API payment endpoint or database table is created**, and no subscription record is asserted.

### Read-only pickup-first display
- Keep the same LocalEats rounded container, warm primary orange accent, two-tab navigation, accessible 44px buttons and original merchant navigation shell. Rename the tabs **Pickup orders** and **Subscription & billing**. The header explains that customers pay directly at their shop and online checkout/payouts are not active.
- Pickup order rows come only from the already-existing shop-scoped authenticated LocalEats API `orders` input in `App.tsx`, after `merchantShopGate.status === "ready"`, `orderReadStatus.state === "fresh"` and the current Firebase user/shop read-scope match. The component checks `currentShop.id === shopId` and every record's `shop_id`, and filters to `delivery_type === "collection"`. No direct payment-table read, local settlement cache, receipt or write is performed.
- Display **order value** when the API row contains a positive finite number. Missing/zero-or-invalid API values are presented as unavailable rather than fabricating a receipt for R0. The `order.payment_status` label is explicitly prefixed **Order API:** and accompanied by **Not independent payment proof**. A `paid` order flag is not a reconciled cash receipt, bank confirmation or payout. No "revenue", collected cash or settlement totals are computed. Paging shows at most 20 rows at once.
- Missing/stale/unverified shop order results fail closed with **Verified order information unavailable**; a fresh verified zero-row result says **No pickup orders in the verified result**, not "No payments occurred".
- Subscription section says merchant billing, invoices and payouts are not active or connected to a verified billing source. Plans and the introductory free period are explicitly future proposals, requiring a separate approved activation phase. No charges or real subscription activation occur.

### Review gates and limits
- Changes only in `src/components/PaymentHistory.tsx`, its read-scope props in `src/App.tsx`, a focused existing regression test, and this documentation.
- This is a financial **truthfulness/UX safety** improvement, not a completed authenticated payment-ledger integration or external reconciliation. Separate P3.2 will design a trustworthy read-only LocalEats API financial feed and permission tests.
- Draft PR targets `main` but **must not be merged** without owner acceptance and separate approval. Preview is configured only for the branch with API read-only mode, pickup ordering OFF, and payment-setting changes OFF. Do not write to Supabase staging/Production, activate real ordering/payment, or change Production environment variables in P3.1.

## Merchant Payments P3.2 — Plans, current mode and safe countdown (Preview only, 2026-11-10)

Owner approved a read-only visual extension after P3.1: show **Free**, **Plus R199/month**, **Pro R399/month**, and **Premium R499/month**, highlight the merchant's current API-reported mode/tier, and display a live days/hours/minutes/seconds countdown to a confirmed end date. The free introductory offer is planned for **three calendar months**; no global start date, billing activation or tier entitlements are finalized. Merchant plans cannot be purchased or activated in this release.

**Source and safety:** `src/components/MerchantSubscriptionPlans.tsx` maps only the already authenticated, shop-verified `currentShop` API result into a read-only plan label. No explicit server plan/status means **Free mode** as a billing-inactive display (not a confirmed trial or subscription entitlement). Explicit `subscription_status=trial` plus a timezone-qualified `trial_end_date` is required before showing a free-trial countdown; paid active plans additionally require a recognized `subscription_plan` value and explicit `subscription_expires_at`. Unrecognized/stale timestamps, `created_at`, `trial_start_date`, browser-local dates and `next_payment_date` cannot create an expiration. The component never derives settlement or billing truth from a customer order flag and never makes a write/API call. An expired timer only shows a date warning and cannot suspend or re-approve a shop. Dates display in Africa/Johannesburg.

**Preview validation:** Only on the exact read-only Merchant Vercel Preview hostname, with branch-scoped `VITE_PAYMENTS_PLAN_DEMO_ENABLED=true`, a clearly marked **SAMPLE ONLY** countdown can be toggled to rehearse a 48-hour example. It is not attached to the real shop, not stored and never unlocks billing. `src/components/PaymentHistory.tsx` mounts the plans in **Subscription & billing**, while P3.1 pickup-order facts remain read-only. `src/types.ts` declares optional display fields without claiming backend support.

**Related Home fix:** The old `src/App.tsx` calculation silently manufactured a **30-day** trial from `shops.created_at`. It now requires the explicit API trial status and absolute `trial_end_date`, and `src/components/DashboardOverview.tsx` no longer labels a missing plan as **Active Plan / Professional**. Without authoritative expiry, Home shows **Not verified · See Payments**.

**Later Super Admin workflow (NOT implemented):** See `docs/PAYMENTS_P32_SUPER_ADMIN_RENEWAL_PLAN.md` for the proposed server-owned expiry notification, in-person payment receipt and audit flow, subscription renewal, and strict separation between subscription access and shop approval. In particular, no merchant-facing status, browser timer or recorded cash note may create a paid subscription; the server must verify an authorized Super Admin, receipt and idempotent transition before updating expiry. No automatic shop rejection/suspension/approval is authorized.

P3.2 remains on the existing **draft PR #135**, Merchant Preview only, pending tests, owner review, and separate later permission for billing data/notifications/Production. No database writes, migrations, merges, payment activation or real subscription charges.

## Merchant Payments P3 pre-merge source UX review — final safeguards (2026-11-10)

The owner approved final Payments improvements before a possible merge. Source review of the read-only P3.1–P3.2 UI identified two correctable issues:

1. **Verified shop gate for subscription view.** The Payments screen previously passed an object/id match to `MerchantSubscriptionPlans` without explicitly requiring the same live authenticated shop-ownership readiness as the pickup-order read. It now receives `shopVerified` from `App.tsx`, requiring `merchantShopGate.status === "ready"`, a nonempty authenticated user ID, and matching `currentShop.owner_id`. Both the order view and plans fail closed without the gate. No billing records or entitlements are created or altered.
2. **Free card clarity and mobile readability.** The introductory Free card formerly said "Not available for purchase yet," which misleadingly implies a purchase is required to receive a future free period. It now says "Introductory offer · launch date pending"; paid tiers remain nonpurchasable. Card description typography was increased to `text-xs` with readable line height while keeping the original 1→2→4 column responsive layout.

The safety review also found **existing Settings page** subscription claims that conflict with approved Payments proposals: an old `R0/mo` **"100% Lifetime Discount"** claim, **"permanent 50% discount"**, outdated `Lite` tier details, and a legacy manual card-entry UI. These issues are **not changed in Payments PR #135** to avoid an unreviewed cross-page redesign; they are prioritized for the next **Settings S1 Financial Trust** inspection before any billing activation. They must not be interpreted as confirmed plans, active discount commitments or a secure payment method.

Automated checks and exact-SHA Vercel Preview build are required after this fix; reviewer acceptance still excludes unperformed authenticated browser interaction and visual/accessibility screenshot testing. No Production payment, subscription, automated expiration, data write, billing activation or Super Admin changes are authorized by P3.

## Merchant Settings S1 — Retire unsafe billing form, fictional invoices and unsupported discount claims (2026-11-10)

**Scope:** Merchant Settings Preview only; preserve existing Settings navigation, rounded surfaces, typography and primary colours. This is a security and financial-truthfulness correction, not billing activation.

**Verified historical security defect:** The legacy Settings `Billing & Subscription` screen accepted raw card number, expiration and CVV into React state and saved them as JSON at `window.localStorage["localeats_billing_details"]`. Its `Securely Link Card` action only wrote those values to localStorage and displayed a false "Card linked securely to Yoco vault" success toast. No tokenization or merchant billing authorization was established. The same area fabricated three `INV-2026-00*` invoices, produced a printable receipt and claimed paid subscription discounts. Unsupported `100% Lifetime Discount` and `permanent 50% discount` promises conflicted with approved Free, Plus R199, Pro R399 and Premium R499 future plans. An Account & Staff section also claimed verified bank payouts while no trusted payout status was established.

**S1 corrections:**
- Delete **all raw card inputs**, the browser-only `isCardSaved` state, `Securely Link Card` button, fake Yoco/Peach/PCI claims, fictional invoice list and modal, and arbitrary permanent-discount promises from `src/App.tsx`. Do not replace them with payment-field forms or claim real invoices are paid. Do not add new payment APIs, subscriptions, charges or SQL changes.
- Reuse the existing approved read-only `MerchantSubscriptionPlans` UI in Settings, guarded by a fresh API-verified shop gate and matching authenticated `owner_id`. This shares the exact current-plan/expiry presentation with Payments and does not create billing entitlements. Retain the local Settings category navigation and two-column Billing information layout. The **View Payments** button only changes the dashboard tab.
- Replace fictitious invoice receipts with **No verified subscription invoices available**, and explain that subscription billing/invoicing are inactive. Account > Payouts & Banking now states **Not active** instead of unverified **Verified**/weekly-payout claims.
- The new `src/services/legacyBillingSafety.ts` makes a one-way attempt to **remove the entire legacy `localeats_billing_details` storage key on app mount**, without ever reading, parsing, logging, copying or transferring its sensitive contents. This deliberately clears any older company name, tax number and email drafts stored together with the card values; the former browser draft cannot be trusted as an accounting source. On browser security/storage failure, show an explicit cleanup warning and instruct the user to clear site storage manually.
- This action affects **only localStorage in the browser origin that runs the updated app**. A branch Preview cannot purge data saved at the Production origin, other devices, browser profiles, backups, crash snapshots or prior network/extension copies. The cleanup is not a server-wide deletion or evidence that legacy card details were never exposed. Owner should consider security/incident response separately if real card data was entered previously; do not inspect or reveal cardholder data in the app or tests.

**Verification and release:** Add static regression checks to prove no code retains raw billing payment fields or fake financial receipts, and that the cleanup never retrieves stored values. Require full TypeScript/build + combined Merchant/API CI and exact-SHA read-only Vercel Preview READY. Manual mobile/desktop Settings acceptance remains separate; passing CI does not prove card data are purged on all origins. No Production merge, staging/Production SQL, payment activation, real-order enablement or live data changes without the owner's separate explicit approval.

## Merchant Settings S2 — Pickup-first four-section simplification (2026-11-10)

**Owner-directed scope:** Simplify the Merchant Settings navigation for small takeaway-shop owners while preserving the LocalEats layout, brand styling, core current features and the dormant code for future modules. S2 is layered onto Settings S1 draft PR #136, which is **not yet merged**. The S2 branch/PR is stacked and also not merged.

**Visible categories (formerly 8, now 4):**
1. **My Shop** (selected on initial Settings open): shop profile and location link, with existing storefront editor navigation retained.
2. **Opening Hours:** focused read-only shop availability and weekly-hours status, with a link to the shop profile. A fresh verified shop gate and matching authenticated owner UID must exist before displaying the current `shop.is_active` flag. It explicitly distinguishes shop availability from activated real pickup ordering. The legacy `Save Hours` control only stored Supabase user metadata, not an authoritative shop schedule, so the old complex editor is **not mounted** from normal Settings navigation. Weekly hours are marked **Schedule awaiting verification** rather than displaying an invented schedule or offering a falsely successful save. Future S3 API-backed schedule work will restore editing after a distinct review.
3. **Notifications & Appearance:** retain sound alerts, selectable tones and volume, browser push permission and dark mode. Keep standard LocalEats visual styles and mobile-friendly tabs.
4. **My Account:** personal profile, guided app tour, language settings, Sign Out and a navigation-only **Payments & Plans** shortcut. Personal billing/plan features stay in Payments rather than showing two conflicting billing screens.

**Hidden from ordinary merchant Settings (retained in code):** delivery radius/fees and logistics, hardware/POS/auto-print and integration tests, database/Firestore diagnostics, Staff Accounts, rider marketplace, banking payout shortcuts, and old complex operations and standalone Settings billing panels. These are dormant and do not become active through the four supported Settings category buttons. No active order, menu, shop, subscription or location data is deleted; no database migration/permission/backend change is made. The standalone Storefront, Orders and Payments pages remain unchanged.

**Security/UX safeguards:** Settings navigation has a clear landmark, current-page semantics, keyboard focus styling and minimum 44-pixel touch targets; mobile keeps its horizontally scrollable navigation. The new Opening Hours component contains **no input elements, data writes, Supabase, backend calls or localStorage**. Its availability status fails closed without the verified owned-shop gate. A shop may still be browsable/available while real ordering is disabled; the UI explicitly makes this distinction. Future settings are hidden, not promised as enabled.

**Known limitations and next review:** S2 is a source-based UX/code review with automated checks, not a visual/browser screenshot audit. Real hours editing, seasonal holiday scheduling and status-update authority need a server-backed API verification phase before owner-facing activation. Existing Storefront Profile and app Preferences retain their earlier behavior; do not infer that all legacy operational mutations are secure or verified. Settings S1's legacy card/CVV localStorage purge remains intact and must not be disabled. No merge/Production, payment activation, order activation, database writes or shop-state changes without separate owner approval.

## Merchant Settings S2I — Icon clarity polish (Preview only, 2026-11-11)

Merchant owners asked for clearer Settings icons after the four-section simplification. No Settings route, feature state, backend, stored data, or shop-order behavior is changed.

- The four visible categories now use consistent, clear **40×40px icon tiles**, **21px Lucide line icons** with uniform 2.2 stroke weight and stable touch-size buttons. My Shop retains the Store glyph, Opening Hours uses CalendarClock, Notifications & Appearance uses BellRing, and My Account uses UserRound. Inactive tiles use restrained differentiated accent colors; the active tile uses the existing LocalEats primary orange background with a transparent white icon tile.
- The Preferences Sound Alerts row replaces an unrelated right-arrow with **Volume2**, and Push Notifications replaces its unrelated arrow with **BellRing**. Dark Mode's Sun/Moon icon now matches the size/stroke weight. Existing labels, toggles, audible alert preview, browser permission flow and theme state remain unchanged.
- The read-only Opening Hours view uses the same Store/CalendarClock icons as the navigation, without altering authoritative shop-read gating or enabling the inactive schedule editor.
- Icons are decorative beside visible labels and use `aria-hidden`. Section buttons preserve `aria-current`, focus-visible outlines and minimum 44px targets. No continuous motion is introduced and no new images or font assets are bundled.

Changes are restricted to `src/App.tsx`, `src/components/SimpleOpeningHours.tsx`, Settings regressions, and this documentation. Verify the exact-commit Merchant Preview and GitHub release gates. No merge, real-order activation, payment activation, database writes or Production environment changes without separate owner approval.

## Merchant pickup pilot handover

Both Orders ticket styles and the fallback kitchen board use `PickupOrderActions` for persisted collection orders. A verified Ready order with payment recorded shows **Paid · Awaiting handover** and the primary **Confirm handover** action. Confirm payment and confirm physical handover remain separate. The handover prompt is about food actually given to the customer. The existing authenticated pickup-write gate and server revision checks still apply.

If the handover result is unconfirmed and the original command is retained, **Retry handover confirmation** resends that exact account/order-scoped command, including after refresh. It requires a matching server command receipt before clearing recovery. Session storage only identifies the pending action; it cannot confirm handover, collection or payment. A test-only simulator retains its existing no-write boundary.

Unpaid Ready collection orders with at least 30 minutes since `updated_at` now show a concise advisory in both compact and expanded tickets. The time is explicitly **since the last status update**, not proof of how long food has been Ready or that a customer is a no-show. A native keyboard-accessible **Follow up on unpaid pickup** disclosure guides the merchant to check the latest order and the counter before calling. A call link is available only for a real collection order with a valid formatted phone number; missing or malformed numbers show an explanation. Fake orders cannot offer this follow-up or a real call.

This is local guidance only: expanding it or calling records no follow-up, sends no notification, and confirms no payment, cancellation or collection. Waiting leaves the authoritative order Ready and unpaid. Actual payment and actual food handover still require their separate server-confirmed actions. Rendered-component regressions in `tests/merchant-handover.test.mjs` cover both ticket densities, gate-disabled guidance, disclosure semantics, safe call links, absent/invalid/future timestamps, sample exclusion and payment/status separation; `tests/merchant-unpaid-ready-aging.test.mjs` retains detector boundary coverage.


## Marketing merge deployment boundary — 2026-11-22

The reviewed Marketing/QR branch explicitly disables Git previews in both root and API Vercel configurations. Merchant main remains enabled; API main remains disabled. The existing Merchant release workflow also runs the focused Marketing regression suite. These publication guards do not change environment settings, write flags, API behavior, Customer, Rider or business data.

## L4-H3C — Firestore authority and cross-account isolation (2026-11-25)
H3B.1 combined offline PASS 45506036604; its hosted ACL, geographic parity, alternate/deferred consumer and independent backup gates remain open.
**ADR-020:** exact pre-H3C Customer root d168836960afec5afa705f320b6347495cc0e4cc (same as phase1), Merchant root d6b15ab961f4260c9d02814ed48023cd916c4eb4 diverged. Merchant allowed owner shop provisioning/deletion/approval edits, owner menu edits, participant order updates including deletion of protected fields via unchanged(), unaffiliated rider-pool read, broad authenticated rider profile reads, own user unrestricted role/wallet edits, spoofed chat sender, rider/connection writes. Customer phase1 already denies direct order writes and broad rider reads but still allows public raw shop/menu reads and direct owner mutations; user create permits wallet fields and update misses admin_roles. Source findings, not current hosted-rule evidence.
Consumer audit: Customer src/lib/firebase.ts direct legacy reviews/follows/contact_messages/profiles/user_push_tokens/rider_locations/messages/shops/menu writes; several target names already default-denied by prior reviewed rules. Main storefront uses central API. Merchant src/lib/supabase.ts is real Firestore bridge; src/lib/firebase.ts has user signup/update, diagnostic reads and old seeding/shop/menu functions; App terminal settings still writes require_terminal_sync, terminal_provider/serial. Direct settings and deferred chat/reviews/follows/rider workflow compatibility remain open; do not claim persistence or silently re-enable. Customer functions/src/index.ts exported createOrder callable rejects authenticated requests with PICKUP_CONTRACT_REQUIRED; retained legacy function not exported. Admin SDK bypasses rules; deployed Functions identity, triggers and Storage rules still unverified.
Decision: byte-identical new root and review rules in both repos; deny all browser shop/menu/order/rider/pairing/chat/follower/payment writes; private owner shop/menu reads, customer/merchant historical order/chat reads, own rider profile/connection participant reads and merchant payment reads; no public raw catalog or unaffiliated rider reads. Only ordinary self user document create and allowlisted name/full_name/phone/updated_at updates; UID, role, wallet, reward, arbitrary privilege fields not writable. No Firebase auth/FCM or UI changes. Direct legacy write-dependent functionality may become unavailable under these rules; migration/real-flow compatibility is required before any deployment. No automatic rule publication, root named-project/hash approval guard retained, historical phase1 and Merchant baseline tests retained separately. Demo project, no hosted connection, no new app dependency. Pinned source Customer 0e9f88b6832f511abc4b2d2864d1f0e238a74cdd, Merchant 6bd4f61871751d32f6270b8b7285aac6a6804d4d. Drafts #155 and #254. Emulator pending; do not certify H3C until logs checked. Production rules have not been retrieved or modified; 5 Nov archived deployed baseline is historical only. H3C.1: direct-write truthfulness, active consumer compatibility, Functions/Storage and deployed named database rules evidence. R0 new service spend.

**H3C offline rules acceptance PASS:** run https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45507736726, job 138847196086, exact Customer 0e9f88b6832f511abc4b2d2864d1f0e238a74cdd and Merchant 6bd4f61871751d32f6270b8b7285aac6a6804d4d. Identical rules and archived hashes verified; 6/6 deployment-guard tests and 6/6 emulator test entries passed, including H3C_RULESET_PASS merchant-legacy, customer-phase1, h3c. Loopback-only demo environment. H3C.1 remains necessary for direct client consumer migration, actual hosted rules/Functions/Storage verification and full app compatibility; no deployed security certification or release authorization. H3B.1 blockers retained. No UI or hosted changes.

## L4-H3C.1 — direct write truth and media authority (2026-11-25)
H3C 12/12 actual emulator/guard PASS 45507736726. **ADR-021:** do not use legacy Firestore business writes to bypass the central API, even if hosted rules remain permissive. Customer src/lib/firebase.ts rejects review/follow/contact/chat/read-receipt/rider location/profile mirror/push-token mirror/shop/menu mutations before provider call; demo seed returns false. Active pickup FCM API subscription and protected profile API retained; favorites local/account profile API path retained, redundant Firestore follows removed. Review form retains unsaved comment and displays unavailable. Other legacy callers require compatibility review; no claim of completed feature migration.
Merchant generic Firestore bridge now rejects all mutations, removes write executor, retains reads/Auth. Direct shop/menu helpers return explicit errors, client migration throws (old batch swallowed errors and counted attempted rows), direct Firebase upload throws before network. Delivery settings, terminal provider/serial/linking, shop profile and location save paths now explicitly decline rather than cache or claim persistence; original forms/layout retained. These unsupported saves are intentionally unavailable, not successful migrations. Existing pickup availability/order API unchanged; actual physical card machine payment is not terminal integration. Normal Firebase sign-in/user profile document path retained. 
Neither repository has root storage.rules, Customer firebase.json has no Storage deployment mapping; no conclusion about hosted bucket rules. Merchant prior flat folder/name uploads logged download URLs, lacked verified server ownership; review-only matching storage-h3c1.rules denies all client access, not connected to production config. Requires bucket inventory, existing image URL compatibility and server-controlled media upload/R2 contract before any publication. Token URLs/IAM/hosted Storage not certified. Emulator tests guest/owner/merchant/stranger with synthetic file, no real bucket.
Customer functions/src/index.ts exported createOrder onCall rejects unauthenticated and all authenticated requests (PICKUP_CONTRACT_REQUIRED), retained legacy implementation is not called/exported; source regression preserves this guard. Actual deployed callable identities/Cloud Functions IAM, triggers, Storage and named Firestore rules remain unverified. No Functions deploy. 
Draft Customer #156, Merchant #255; pinned runtime/test Customer 590652aad1fbc567aa4f9121020a2a5e5ce1589a, Merchant 4ba7613cd78e9b25b1bb66f7db0b09d1669d2a4e. Four-job combined app/API and Storage emulator CI pending. H3B.1 consumer/deployment/backup, geographic parity and real-device gates remain open. Do not advance H3D until H3C.1 candidate checks accepted; further active consumer truthfulness and hosted verification required before release. R0 new services, no hosted modifications, no UI redesign, no app dependency changes.

### Verified H3C.1 partial evidence and retained legacy paths
Run https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45509100312: Storage job 138851880474 PASS, one emulator test with guest/customer/merchant/stranger, three paths each, denied read/delete/metadata and preserved privileged-seeded synthetic file. Customer job 138851880926 PASS, 233/233 root + 1/1 legacy HTTP test, lint/build/signup/Home browser checks. API job 138851881312 PASS, 247+5=252/252. Merchant job 138851880936 pending at writing. Follow-up retained source audit: MenuManagement handlers still contain legacy mutations behind menuWritesUnavailable guard; RiderManagement has dormant optimistic cash/pairing/fleet success paths, not mounted by inspected App.tsx (no import/reference). AI scanner has retained import paths and writes; full dependency reachability and deferred feature tests remain separate. Do not remount these workflows or infer they are safe from the bridge denial alone. ShopProfile GPS and area-filter notices are local form feedback, not a server-save receipt. Hosted access remains unverified. No hosted modifications.

### H3C.1 regression recovery
First run 45509100312: 3/4 jobs passed; Merchant root suite 178/179 due to historical test demanding exactly the direct terminal write now forbidden. Merchant lint 0 errors/23 warnings, TypeScript/build/tag browser all passed. Replace obsolete terminal assertion with negative write and explicit unavailable confirmation; retain heartbeat/API assertions. Remove unused location hook callback dependency and obsolete state dependencies to remove newly introduced warning. Corrected Merchant pin e9cb0db81c3e6f10e54fb1b793c24ba986720f4f; Customer pin unchanged 590652aad1fbc567aa4f9121020a2a5e5ce1589a. Corrected workflow 2d1ffb6d164bebc4a19b4440ab37d846cc7726a0 pending. No hosted changes.

**H3C.1 corrected acceptance PASS:** run 45509465641, all four jobs completed successfully; exact Customer 590652aad1fbc567aa4f9121020a2a5e5ce1589a and Merchant e9cb0db81c3e6f10e54fb1b793c24ba986720f4f. Customer 234/234, Merchant 179/179, API 252/252, Storage 1/1 = 666 entries; browser/build/type checks passed, Merchant 0 lint errors/22 existing warnings. H3D can begin isolated review. All hosted, consumer compatibility, independent backup, authoritative editing and media release gates remain open. No deployment approval.

## L4-H3D — bounded API admission, secret references and log hygiene (2026-11-25)
H3C.1 666/666 test entries and 4/4 jobs PASS 45509465641. **ADR-022:** central Express server previously had implicit 100KB JSON limit, no mounted request rate budget, raw error/provider logs in admin auth/init, catalog, order, merchant, admin and rider paths. Add per-warm-process fixed-window admission before JSON/routes and before Firebase verification; verify revocation as before; budget after verified UID, never trust client IP, caller UID, token hash or request-specific resource ID. Provisional 60s per-instance budgets: all requests 1200; Firebase verifier attempts 600; per UID ordinary read 240, writes 60, quote 60, notifications 30, push test 5. OPTIONS exempt; HEAD categorized with read and side-effect notifications. Bounded 4096 active UID/category buckets, expired cleanup, no live eviction; full capacity returns 429, Retry-After and no-store, no fake save. Shared budget can throttle legitimate users under abuse; warm process restart/scale-out bypasses instance quota and is NOT distributed protection. Review actual request cadence and client backoff, retry/idempotency, load, verified gateway/IP and persistent distributed edge quotas before release; no purchased service or new dependencies. Explicit 100KB JSON retained, compressed bodies rejected, sanitized 400/413/415 and generic 500; bearer length limited to 8192. Raw provider messages removed from inspected API logs, no secret values logged by new middleware. Existing business error handling/gates retained. 
Secrets: server Supabase/Firebase Admin/delivery proof env references confirmed; API ignores .env/service-account files; placeholders remain for test imports. No rotation or hosted settings changes. Tracked-source filename/marker/env-reference-only inventory queued, not history, hosted environment, credential validity, or full secret scan. No secret values printed. Other legacy server, Functions, frontend logging, CI history and actual deployment config require separate audit. H3D candidate tests use synthetic provider and mounted routes; no real provider calls or live load. Customer pin 74189becece0530471ece0ede58df7c9d66c2d0e, Merchant/API 911540be8c2db6247c13386e165a4a51eb5f8c71. Draft #157/#256; combined CI pending. No UI, hosted changes, merges, spend. All H3B.1, H3C/C.1 compatibility, hosted Firebase/Storage/Functions, geographic parity, backup, actual device and authoritative merchant editing gates remain open.

### H3D first verification and recovery
Run 45511701899 inventory 138860768157 PASS: only .env.example files in matched credential filenames, no private-key PEM markers or privileged VITE variable names matched in two pinned current snapshots; server secret reference paths include Customer server.ts, central API auth/database/proof code and test fixtures. This is a heuristic inventory, not credential/history certification. API first run 249/250 package plus 5/5 Preview; all three new admission tests passed. Older launch gate ordering assertion required exact app.use(express.json()); corrected to require presence and correct ordering of explicit parser. Source inventory also identified raw provider logs in authorizeSuperAdmin, orderService, adminRiders; sanitized. Final runtime/test pin Merchant 86118d093833f43ce34c9f29f0f1eb1d5a115e26, Customer 74189becece0530471ece0ede58df7c9d66c2d0e; workflow 47c35627ea587d138f5c5254df96379830d0accc. Final combined verification pending. All previous gates remain open; no hosted changes or spend.

### H3D lint recovery
Run 45511871887: Customer, API 255/255 and source inventory passed; Merchant job 138861361630 failed root lint on 13 unused catch bindings after log redaction; 179/179 tests, TypeScript, build and browser all passed. Removed exactly those 13 unused catch bindings across six API files (no ESLint suppressions or logic changes). Corrected Merchant pin 36aac4b5d2289f7a4e29e53e4c2fcf1a9bf7b962; workflow f0422aae7ec2075ff9ae37be336e401d0452bbcf. H3D gate not passed until rerun completes. No hosted changes.

**H3D corrected combined acceptance PASS:** run 45512242750, all four jobs succeeded. Exact Customer 74189becece0530471ece0ede58df7c9d66c2d0e, Merchant/API 36aac4b5d2289f7a4e29e53e4c2fcf1a9bf7b962. Customer 234/234, Merchant 179/179, API 255/255 = 668 entries, plus source inventory; build/browser/TypeScript and lint gate passed. All earlier release blockers, distributed rate limiting, actual traffic and credential-history/hosted configuration gates retained. H3E may begin offline. No production release approval.

## L4-H3E — combined security acceptance (2026-11-25)
H3D final corrected 4/4 PASS 45512242750, 668/668 test entries, 0 Merchant lint errors/22 existing warnings, all browser/build checks. **ADR-023:** combined offline acceptance must use exact same stacked Customer and Merchant/API candidate pins for all app/API, database, emulator and source inventory jobs; passing separately on old commits is not enough. Preserve prior release restrictions, no UI change, no live accounts, credentials or data, no deployment.
Compatibility corrections: central server CORS exposes Retry-After only to existing permitted origins (no origin/method expansion); legacy Customer catalog aliases relay upstream 429 with fixed local error and safe numeric Retry-After 1..60 (default 60), no arbitrary response forwarding or data fallback. Customer pickup API returns 429 as error, no automatic retry; cancellation retains exact saved command on 429; Merchant command recovery retains exact command until receipt. Customer create source retains pending idempotent payload on 429; actual create recovery still requires full flow acceptance. No general polling backoff implemented. Actual browser/proxy behavior not tested live.
Source cadence: one visible Customer tab 2 order-history +2 notifications per minute, catalog every 60s with one listing + one menu per shop (up to six concurrent); Merchant 4 order polls+2 shop reads per minute. Focus/online/push/startup/manual refresh/menu and multi-tab bursts add traffic. New mounted API synthetic schedule 25 Customer and 25 Merchant identities, four shops, each minute 450 requests incl 325 Firebase verifier mocks, two fake-clock windows = 900/650. It also includes one quote/create/merchant command per identity/window. Sequential stub handlers, not DB, provider latency, concurrency, load or production throughput proof. Shared auth budget 600/minute/instance; double-tab/burst scenario can exceed it, adversarial exhaustion can deny legitimate requests. Distributed gateway quotas and bounded backoff are outstanding. Do not increase limits based on this test alone.
H3E exact source pins Customer b5720a74d4f2c2df013c51e6525b18426214c0da, Merchant/API 92528150700513b08c3f984987fb555aab7e0fa2. Workflow a891ac285efeb71f46ad60c6d85899fc17191ab8, eight jobs: Customer, Merchant, API, credential source inventory, Firestore emulator+guard, Storage emulator, disposable ACL forward/rollback/reapply, disposable recorded SQL transaction/geography/concurrency replay. All application/emulator execution loopback isolated; PG17 Docker --network none. No hosted SQL or Firebase rule changes. Review SQL remains outside active migrations; Storage rules remain review-only. Draft Customer #158, Merchant #257. CI pending.
Open release blockers: exact active hosting and alternate Localeats-v2/legacy consumers, Rider/Admin compatibility, hosted ACL/obsolete geographic guard (draft only), fresh metadata and independent real backup restore/rollback, named deployed Firebase rules/Functions/IAM/Storage/legacy media URLs, authoritative merchant menu/shop editing and unsupported settings/review/chat/favorites/rider paths, real revoked/disabled Firebase, real push/GPS/first pickup acceptance, hosted flags and controlled-pilot release approval, client backoff and distributed abuse resistance, credential history/hosted secret configuration. Candidate offline pass will not certify any of these. R0 additional services; no UI modifications, main merge, hosted writes or deploy.

### H3E verified early evidence
Run https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45512711949: API job 138864233494 PASS, 252/252 package + 5/5 Preview (257 entries), actual server CORS and 900 synthetic sequential requests/650 mock auth verifications across two simulated windows passed. ACL job 138864232695 PASS: atomic drift rollback, least privilege, exact permission/policy roundtrip, reapply all confirmed in logs. Source inventory job 138864233061 PASS, exact same candidate pins confirmed; not a credential certification. Other five combined jobs pending at this point. Keep all release blockers open and do not advance H4 until full H3E candidate acceptance. No deployment or real provider calls.

### H3E further verified evidence
Same run 45512711949: transaction/geography job 138864233077 PASS, 5 archived-source checks, schema-only restore, six town-label parity, three observed-lock races, atomic rollback and stale price/availability rejection. Firestore job 138864233217 PASS 6 guard +6 emulator entries across three exact rule sets; Storage job 138864233171 PASS 1 entry. Customer job 138864233144 PASS 235 root tests +1 legacy HTTP test, including 429 rejection and exact cancellation retry, lint/build/signup/Home browser checks. 7/8 jobs confirmed; Merchant final status pending at this recording. All H3E release restrictions remain.

**H3E combined candidate acceptance PASS:** run 45512711949 all eight jobs completed successfully on exact Customer b5720a74d4f2c2df013c51e6525b18426214c0da and Merchant/API 92528150700513b08c3f984987fb555aab7e0fa2. Customer 236, Merchant 180, API 257, Firestore 12, Storage 1, archived SQL source 5 test entries = 691; additional actual ACL/transaction/geography and browser assertions and source inventory passed. This is isolated acceptance, not release authorization. All ADR-023 blockers retained; H4 offline performance work may begin. No hosted changes, merge, deployments or new paid service.

## L4-H4A — measured performance baseline (2026-11-25)
H3E combined offline PASS 8/8, 691/691, run 45512711949. **ADR-024:** measure before architecture or dependency changes; no UI/runtime changes, production deployment, live load test, paid services, or new app dependencies. Existing H3E actual builds: Customer 7 JS files 2,704,216 raw/720,918 gzip9 bytes, CSS 271,529 raw/36,546 gzip9; Merchant 4 JS files 3,598,562 raw/959,887 gzip9, CSS 241,078 raw/34,116 gzip9. Main Vite chunk log Customer 1,933.15 kB raw/504.93 kB gzip, Merchant 3,222.28 kB raw/859.74 kB gzip (Vite gzip method differs). PWA precache 2922.71 KiB/14 entries Customer, 5900.36 KiB/16 Merchant, total precache != startup transfer. H3E fixture first verified card 81ms, complete 1101ms at 320/390/1440, deliberately mocked menus, NOT real app latency; CI build 11/9s not page load. Merchant static imports many secondary tabs, PDF/export stack and onboarding/diagnostics candidates; Customer retains existing lazy checkout/map/tracking chunks. Need import graph/bundle analysis before changes; no C++ or framework rewrite.
Source request counts: public approved list one query; menu route verifies publication then selects menu, so 1+N HTTP and 1+2N DB reads per complete refresh, with six concurrent menus and 15s in-memory TTL/coalescing; listing currently reads approved/nonarchived and applies pilot IDs after fetching. No pagination/bulk bounded read in inspected route. Four shops 5 HTTP/9 DB reads; 100 shops 101/201. Customer history/inbox each 30s = 240 protected reads/hour; catalog each 60s = 60*(1+N) public HTTP/hour. Notification inbox SELECT plus awaited push claim RPC when Firebase initialized; if job found, sendable/finish RPC + FCM may add latency. Merchant order poll 15s = 240/h and shop verification 30s =120/h; order inbox checks ownership, recent list, at least one unfinished page, potentially extra pages; no fewer than 3 DB reads per poll when owned shop, plus ownership polling, menu reads, startup/focus/manual/FCM. Steady state excludes errors/retries, visibility etc. H3E 900 synthetic admission requests/650 auth mocks across 2 windows; per process not load benchmark. 429 preserves command, no general backoff. Need bounded account/route-scoped Retry-After read backoff/coalescing, no auto replay of writes, foreground wake/fallback and freshness truth. Multi-tab, provider verification and catalogue fan-out remain capacity constraints.
Read-only hosted catalog metadata inspected 2026-11-25, no business rows: menu_items only PK(id), orders PK/idempotency plus created_at DESC, rider_id, (shop_id,created_at DESC), status, shop_id; no user_id index, no menu shop_id index; ready inbox partial (recipient_uid,occurred_at DESC,id DESC) WHERE kind='ready', outbox due partial (next_attempt_at,id) WHERE pending/sending; existing current-shop owner partial unique. All returned indexes valid; scan counters cumulative with unknown reset window (orders shop_id 7792, created_at 1481, ready inbox 1400, due 2419) not usage rate. Do not add/drop indexes without query plan, write/storage tradeoff and full schema review. No hosted EXPLAIN ANALYZE, stats reset, index DDL or business query. New PG17 synthetic lab copies relevant index subset on reduced tables at 2,500 and 25,000 orders, 400/10,000 menu rows, 100 shops and 1,000 synthetic users; EXPLAIN ANALYZE BUFFERS TIMING OFF, not full schema or production cost. 
Security follow-up found during Vite inspection: Merchant vite.config.ts explicitly defines process.env.GEMINI_API_KEY from loadEnv(mode,'.','') for client bundle substitution. No actual value examined, no claim of leaked credential; trace reachability and built artifacts safely, remove if unnecessary; rotate only if exposure verified and authorized. Google Maps browser key separate restricted-public-key review. Keep all ADR-023 blockers.
Proposed targets (not measured outcomes): initial compressed JS+CSS -25% Customer and -35% Merchant from measured cold-shell baseline, total JS+CSS gzip9 <=570kB and <=750kB respectively (stretch); cold mobile profile median FCP -25% same runner profile; first verified card remains progressive, no visual regressions; catalog bounded batch/lazy menu target <=3 HTTP and <=4 DB reads for 4-shop initial view, never bypass publication/4km/price; >=50% reduction idle protected polls while keeping ready/order fallback within existing 15s merchant/30s customer when active or pending, explicit stale data states; 429 no new automatic mutation, respect Retry-After; query tuning aim >=80% fewer scanned rows/shared buffers for history/menu at 25k synthetic orders/10k menu rows, same ordered rows, preserve security/transaction gates, assess write overhead. API mock p95 no >10% regression on same runner; real device/hosted p95/TTFB, actual provider and DB spend remain unverified. Targets may be revised on evidence.
New isolated benchmark pins Customer 8e39f6ff8f01ac1ec573b87b16afd67395ad702e, Merchant 130ae5146a749b3cea76e2e94c52b0212231db8a, workflow f261f3173a0dbcbe7173b77dfafd295f87f75cd8, run 45514576070. Browser locally served gzip level6, fresh context/service workers blocked, 390x844, CPU4x, 150ms/1.6Mbps simulated profile, 3 samples each, external requests blocked; cold shell only not genuine authenticated workflow. API mock repository, 10 warmups + 100 measured requests per route, concurrency 5, p50/p95/max, payload bytes and call counts; no provider/DB latency. PG17 isolated network none. Draft #159/#258. Results pending. R0 new spend; no architecture change.

### H4A verified API and PostgreSQL baseline
Run 45514576070 API job 138870599787 PASS. Four cases, 10 warmups then 100 samples each, concurrency 5 (400 measured HTTP), loopback Node22 and mocked providers/repository:
| Case | p50 ms | p95 ms | max ms | response bytes | repository calls per 100 | auth mocks per 100 |
|---|---:|---:|---:|---:|---:|---:|
| health fixture | 3.321 | 5.233 | 5.958 | 15 | 0 | 0 |
| catalog 100 shops | 2.183 | 3.627 | 4.142 | 11206 | 100 | 0 |
| menu 20 items | 2.419 | 3.343 | 3.551 | 2461 | 200 | 0 |
| authenticated fixture | 1.988 | 2.813 | 5.693 | 16 | 0 | 100 |
RSS 121,229,312 bytes, heap used 33,469,520, event-loop p95 12.354 ms at sample end; not a capacity or hosting sizing claim. No hosted auth/DB measured.
PG17 job 138870600386 PASS at both scales; reduced synthetic schema and observed hosted index subset, execution buffers (not planning buffers), planner total cost (not ms or money).
| Query | 2500 orders/400 menu execution ms, buffers | 25000 orders/10000 menu execution ms, buffers | Larger scale planner top cost |
|---|---|---|---:|
| Customer history | 0.210, 66 | 1.876, 658 | 1033.64 |
| Merchant recent | 0.063, 27 | 0.108, 53 | 176.54 |
| Menu by shop | 0.034, 4 | 0.667, 84 | 209.00 |
| Ready inbox | 0.037, 5 | 0.096, 27 | 80.61 |
Customer history sequentially scans all 25k and discards 24,975, menu scans all 10k and discards 9,900. Merchant recent uses existing shop/created index + incremental sort; ready inbox uses existing partial index (bitmap + sort). Prioritize evaluating customer (user_id,created_at DESC,id DESC) and menu (shop_id) indexes locally; compare exact predicates, both current orders/history and keyset, write cost and buffers. No hosted DDL. Browser still running at recording. Default-branch search only: Merchant jspdf appears in Marketing/counterSign/TableTentGenerator and deferred RiderManagement; Gemini variable found in config/docs, no confirmed compiled key. Exact candidate build reachability still needs safe proof.

### H4A completed baseline — 3/3 jobs PASS
Run https://github.com/mehey9184-maker/LocalEats-app/actions/runs/45514576070. Browser job 138870599992 PASS, exact audit pins 8e39f6ff8f01ac1ec573b87b16afd67395ad702e and 130ae5146a749b3cea76e2e94c52b0212231db8a (benchmark-only changes from H3E). Three cold 390x844 samples each, synthetic CPU4x/150ms/1.6Mbps profile with external hosts blocked:
| Component | FCP samples ms | median FCP | median DCL | median load | initial JS encoded bytes | initial CSS encoded bytes |
|---|---|---:|---:|---:|---:|---:|
| Customer | 760/768/792 | 768 | 3291 | 3296 | 504932 | 37598 |
| Merchant | 5448/5408/5472 | 5448 | 5268 | 5272 | 859867 | 35053 |
All samples root mounted, zero uncaught runtime errors; 2/3 external hosts blocked respectively, no real sign-in or API. Initial JS+CSS encoded totals Customer 542530 B, Merchant 894920 B; not total network payload or usable/authenticated time. FCP can be a splash/background, not ready-to-order; DCL is a separate metric. Targets pinned: initial JS+CSS <=407000 B Customer (-25%), <=582000 B Merchant (-35%); mobile-profile median FCP <=576ms and <=4086ms respectively, with same rendered shell and no delaying content merely to game metric; track DCL, load and actual interaction/first verified card. For Customer first verified fixture, H3E 81ms/1101ms separate fixture. All targets proposals subject to repeat measurements. Actual low-end phone, real provider/auth/network and hosted DB timing still unavailable.
Next H4B: investigate exact import graph and lazy boundary for merchant marketing/export/diagnostic/settings and Customer startup; preserve original design/navigation, do not remove features; first address unsafe Gemini define via synthetic sentinel/no real credentials, keep security follow-up open. Subsequent H4C query/index review and catalog batching, H4D polling/backoff, H4E remeasure and regression. No architecture change or release approval. H4A baseline accepted; all H3E blockers remain. R0 additional spend.

## L4-H4B — startup bundle boundaries (2026-11-25)
H4A baseline 3/3 PASS 45514576070; accepted source heads Customer 858d958c90439487d31975463a1a5a64f8c6a03e, Merchant 627f5be2ec71664d6c93aa51370a1d49e9f2569f. **ADR-025:** defer secondary route components rather than delete/rewrite them or introduce new dependencies. Customer notifications, rating, settings, contact and order history now load at existing screen conditions with local Suspense/WidgetErrorBoundary; existing checkout, tracking, map and cropper boundaries retained. Avatar compression loads only during photo processing. Removed unused root QRCode, recharts and jsPDF imports (no call sites in exact App.tsx); actual emitted savings require graph evidence. Merchant overview, orders, menu, marketing, coupons, insights, payment history use existing tab Suspense; storefront, onboarding, editing profile, legal and diagnostics have scoped loading boundaries. Original feature modules and JSX props retained. Legal mounts when opened; diagnostic component mounts on first open and stays mounted thereafter to preserve state and original reopen behavior; no new permissions or writes. Order alerting, auth, ownership, GPS, pickup command and push logic retained; no feature reactivation. Loading states only; no redesign. 
Merchant Vite removed explicit process.env.GEMINI_API_KEY substitution. No actual secret inspected/rotated; separate browser Maps configuration unchanged. Exact source grep filenames and synthetic marker check in built assets only; no hosted artifact/history credential certification. 
CI pins Customer d30c5ca02853d99fb643e780672aac61d3f947b4, Merchant b90c9e722febb7a483eaa3aa0442bf16ddc20a40; workflow 59dee9af9154b1e20db151f8bac8c849ef88ab09, draft #160/#259. Eight H3E security regression jobs plus same-run before/after browser, Rollup emitted entry/static-import graph, module rendered bytes by package, named feature chunk membership, synthetic secret marker. Same locked dependencies, original Vite config, exact baseline then candidate, three cold 390x844 samples each, simulated 1.6Mbps/150ms/CPU4x, external network blocked, no real auth, service workers blocked. PWA precache still includes deferred assets; initial page transfer != install/update transfer. Keep this explicit future optimization gate. H4A targets: cold JS+CSS <=407000 B Customer and <=582000 B Merchant; median FCP <=576ms / <=4086ms with no UI regression; not guaranteed from lazy boundaries alone. Need actual authenticated navigation, chunk fetch failure/recovery, service-worker update and device tests before release. All ADR-023 and H4A blockers remain. No Production deployment, hosted config, schema, API, merge or paid service. CI pending.

### First H4B run — measured before/after and layout freeze recovery
Run 45515653363 job 138874270870 PASS: baseline and candidate compiled on same runner and locked dependencies, 3 cold browser samples each. Candidate exact Customer d30c5ca02853d99fb643e780672aac61d3f947b4, Merchant b90c9e722febb7a483eaa3aa0442bf16ddc20a40.
| App | Baseline initial JS+CSS bytes | Candidate | Median FCP baseline/candidate ms | Median DCL ms | Median load ms |
|---|---:|---:|---|---|---|
| Customer | 542530 | 512568 (-5.52%) | 752 / 760 | 3265 / 3093 | 3271 / 3098 |
| Merchant | 894920 | 445122 (-50.26%) | 5468 / 2972 | 5290 / 2779 | 5295 / 2783 |
All 12 cold samples mounted root, 0 uncaught runtime errors; service workers blocked, external auth/network blocked, no genuine dashboard sign-in. Merchant exceeds 35% initial and 25% FCP targets; Customer misses both 25% targets. Exact Rollup static graph: all 12 named Merchant feature modules were in eager entry before, now each in non-eager chunks (DashboardOverview, ShopProfile, OrdersManagement, MenuManagement, Coupons, Marketing, Insights, PaymentHistory, LegalDocsModal, DiagnosticUtilityModal, CreateShopOnboarding, EditProfile). Merchant @google/genai, recharts, jspdf no longer in eager graph; Leaflet remains eager via root marker configuration; Firebase Firestore/Auth and framer-motion remain eager. Customer all 5 named screens and browser-image-compression move out of eager entry; Firestore remains largest reported package rendered-length contributor (~1,184,381 bytes before minification), React DOM ~561,127, auth ~290,416, motion-dom ~287,164, re2js ~247,024. Rendered module lengths are not compressed bytes or per-package transfer estimates. Exact package/chunk/import graph in job log. Synthetic Gemini marker absent from all scanned dist assets for both versions, so previous leakage not reproduced; configuration substitution removed, no historical/live secret certification. Default PWA precache continues including lazy chunks (Customer 22 entries 2924.18 KiB vs 14/2922.71); first-load transfer reduction must not be claimed for install/update. Total gzip9 JS+CSS Customer 761931 vs 757464, Merchant 1007201 vs 994003, slight increase despite smaller eager payload.
First combined run 8/9 jobs PASS: Customer 236/236, API 257/257, Firebase and DB/ACL all passed, Merchant 179/180 (only layout freeze: two new fallback className literals in App.tsx; lint 0 errors/22 warnings, TypeScript/build/tag browser passed). Extracted fallback indicators to DeferredModalLoading.tsx, preserving original App.tsx class count 553 and exact hash 4d319062 (direct recomputation verified), no test weakening. Corrected Merchant pin 2766dba4a02b6cff4b6b5116cfa38189b936c4ca, same Customer pin, workflow b1c58d0c36f113d834950c270142437531f6724a, corrected run 45515992103. Final acceptance pending. Next H4B.1 should investigate safe reduction of Customer legacy Firestore reachability and optional services; avoid deferring auth or push blindly. Merchant actual authenticated tab timing, PWA lazy-chunk cache/update and real-device checks remain open. No production changes, R0 additional service spend.

### H4B.1 preflight — no further runtime change
Exact Customer candidate src/lib/firebase.ts statically imports Firestore, eagerly initializes exported db (and Functions) alongside Auth. src/lib/supabase.ts imports auth from that same module, so even sign-in carries Firestore. App.tsx mounts GlobalChatListener (returns before subscribing if no active orders); component statically imports Firestore and subscribes legacy messages for active orders, including when pickup history is present; store details still invoke FirestoreService.getReviewsForShop, addReview fails closed. Those are concrete remaining reachability/compatibility paths, not authorization to remove or revive them. H4B.1 should separate Auth/FCM from optional legacy read paths, review account scope and deferred chat/review behavior, preserve API authority and all H3C rules, then remeasure. Do not claim ready-to-order latency from FCP. Merchant initial loading improvement shifts chart/PDF/AI parsing to requested feature navigation; test authenticated order and overview transitions and offline chunk recovery before release. Corrected App class sequence directly recomputed 553/4d319062, exact freeze PASS without changing the test. Final nine-job rerun pending.

**H4B corrected acceptance PASS:** run 45515992103 all nine jobs successful, exact Customer d30c5ca02853d99fb643e780672aac61d3f947b4 and Merchant 2766dba4a02b6cff4b6b5116cfa38189b936c4ca; Merchant 180/180, 0 lint errors/22 existing warnings; original class freeze passed. Corrected same-run initial bytes Customer 542530 -> 512568, Merchant 894920 -> 445158; median FCP Customer 760 -> 748ms, Merchant 5444 -> 2968ms; median load Customer 3284 -> 3102ms, Merchant 5285 -> 2786ms. All 12 samples root mounted/no uncaught runtime errors, synthetic marker absent. Customer target remains unmet; H4B.1 authorized offline only. All release gates retained.


## L4-PG1 — 2026-12-17 release-gate evidence (draft, no runtime change)
Staging-only managed resume ACTIVE_HEALTHY; Production INACTIVE, public pickup NO-GO. Read-only metadata confirms existing hard-off triggers and six absent operational RPCs; 12/12 active quote-view fields, 5/5 menu fields; staging-only no-write safety preserved. Independent backup/restore, exact provider identity and hosted functional acceptance remain open. Source-cadence run 50144232635: 257+5 regression pass, 20 shops/225 foreground 7,517 sent, 6,000 accepted, 1,517 rate limited, 2,140 dependent menu skips. See [PG1 full record](docs/LOCALEATS_L4_PG1_STAGING_CADENCE_20261217.md). All previous UI/functionality, limits, original drafts and release blockers unchanged; R0 no purchases/deploys. No public ordering.


## L4-PG2 — 2026-12-17 disposable release-gate evidence (draft only)
PG2 draft #295, [record](docs/LOCALEATS_L4_PG2_DISPOSABLE_PARITY_20261217.md), run 50147563550 both jobs PASS and H2B 50147563618 PASS. Independent synthetic PG17 full data restore, checksum and schema/ACL/RLS/function/index/trigger comparison plus exact payment constraint behavior, existing pickup geography/races/replay/lease fencing, rollback and corrupt archive rejection passed. Actual hosted encrypted backup, missing staging base coordinate aliases and six intentionally absent operational RPCs remain blockers; no stage restoration or schema change. 20/225 baseline 1517 limits and 2140 menu skips; optimistic omitted-menu + phase model still 54 limits, 20/275 522 limits even protected-only. No functional capacity correction deployed, no weakening caps, no runtime/UI change, no Production or public orders; launch NO-GO. R0.


## L4-PG3 — 2026-12-17 capacity correction (draft only)
Draft #296 from #295; [record](docs/LOCALEATS_L4_PG3_CAPACITY_CORRECTIONS_20261217.md). Final run 50149986286 PASS (259 API +5 strict preview +4 actual pinned Customer cross-repo), H2B 50149985103 PASS. Explicit 1–20 valid published pilot IDs now narrow existing public approved/unarchived query in draft runtime; retain original outer publication filter and legacy absent/empty/large/unsupported paths, no error fallback. Synthetic listing 100→20 equal filtered results; no admission or pricing change. Test-only two-call menu transport and independent protected frames both zero 429 in 4 mixed cases (20/275 4809 accepted, 27500 menu pairs), reconnect 957 accepted, but all-active 476 limited (49 merchant inbox &19 quote); therefore not shipped or mounted. Actual browser lifecycle/gateway/hosted/provider and backup/security release gates remain open. Production, staging hard-off, original UI, drafts and R0 preserved, public orders disabled.


## L4-PG4 — 2026-12-18 original Customer lifecycle and peak gate (draft only)
[PG4 record](docs/LOCALEATS_L4_PG4_CUSTOMER_PEAK_20261218.md), Merchant draft #297 from #296, exact run 50185681015 both jobs and H2B 50185681072 PASS, 259 API+5 strict Preview+4 pinned crossrepo+3 Customer deadline tests. Independent stream/browser fixture passes timing, partial/cancel/backoff/generation; revocation-between-reads counterexample blocks transport adoption. Original same-UID stale response reproduced; Customer #206 run 50186861927 PASS 252 tests, TypeScript/build, guarded original separate-read lifecycle. 10/225 all-active prototype 4875/4875; 10/275 151 limited; 20/225 concentrated 42 limited vs distributed 5175/5175; 20/275 476 limited, phase shift 473, steady auth 670>600 before quotes. No capacity runtime stream/cap changes, unproven hosted/schema/backup/quote/device/security gates retained; #73 open, public orders NO-GO. Production, original UI, prior drafts and R0 preserved.


## L4-PG5 — 2026-12-18 protected-read capacity and hosted blockers (draft only)
[PG5 record](docs/LOCALEATS_L4_PG5_SECURE_CAPACITY_20261218.md), Merchant draft #298 from #297, Customer #206 pinned and unchanged. Run 50189161004 PASS (259 API +5 strict Preview +4 cross-repo); H2B 50189160859 PASS. Fresh auth per original protected GET and independent category caps/revocation preserved in test-only checked envelope, but 300 pairs exhausted 600 auth, extra outer all credit made capacity worse; no runtime adoption. All-active 10/225 2046 HTTP 429, 20/225 2384, 20/275 3642; protected-only 20/275 3100/6100 429. Mixed 10/225 3, 20/225 123 429. Staging read-only inventory confirms 3 hard-off triggers/zero operational order rows, 6 RPCs missing; actual backup, live quote parity, hosted exact pin/isolation/R0 eligibility open. #73 stays OPEN, public pickup NO-GO. No Production, staging write, UI, prior drafts, limits or paid-resource changes.


## L4-PG6 — 2026-12-18 bounded operational pilot and hosting/backup (draft only)
[PG6 evidence](docs/LOCALEATS_L4_PG6_BOUNDED_PILOT_20261218.md), draft #299 from #298, Customer #206 unchanged. 50384069776 PASS (268 inherited + 13 original-route cohort scenarios including expected overload), H2B 50384069795 PASS. 10 shops 35 active+5 idle/225 enrolled single-menu wake 4361/4361 peak 301 auth/881 all; 20 shops 20+5/225 single-menu wake 5148/5148 peak 336/1068. 225 idle foreground at 20 shops 3701 denied, not viable; larger batched cohorts not robust to fragmentation. Proposed 30-minute supervised windows only after release gates, not an enforced cap/reservation or live acceptance. Staging triggers unchanged, six missing routines; real backup preflight checklist only, no actual archive, Cloudflare static/Worker conditional R0 (plan permission missing, operational adapter/CPU/auth/shared caps unverified), Vercel stale pair and Hobby restriction. #73 open, public pickup NO-GO. No runtime/UI/Production/staging writes or paid changes; prior drafts preserved.


## L4-PG7 — 2026-12-18 isolated Worker and schema parity (draft only)
[PG7 evidence](docs/LOCALEATS_L4_PG7_ISOLATED_20261218.md), Merchant draft #300 from #299, final run 50388197642 2/2 PASS; H2B 50388197993 PASS 259+5. PG17 six archival routine signatures, service-only invoker ACLs and inherited synthetic backup/rollback/recovery passed. Fresh staging remains missing all six, zero order/events/outbox, three exact hard-off triggers, aliases/grants and duplicate DDL block blind replay. Local workerd original app health/CORS/strict fences, 600 auth cap and 1200 control cap pass; independent instances prove no distributed shared quota. Real provider verification, exact stage delta/actual secure backup, hosted quote/CPU/device recovery/billing still open. No actual provider/dump, runtime/UI changes, prior draft changes, staging writes, deployment or Production. R0/no public orders; #73 OPEN.


## L4-PG8 — 2026-12-18 shared admission, operational schema delta and backup (draft only)
[PG8 evidence](docs/LOCALEATS_L4_PG8_SHARED_DELTA_20261218.md), Merchant draft #301 from #300, exact 7bdddeae4bdaf63ec2a1343c283d43a95a600978: PG8 50391212349 2/2 PASS; H2B 50391212374 259+5 PASS. Local two-worker shared SQLite coordinator preserves 1200/600/category caps, persistence and fail-closed behavior; fake auth only, not mounted. Exact PG6 virtual replay 10 shops 35+5 active/idle, 4361 requests/7323 coordinator calls/8419 logical writes; 20 shops 20+5, 5148/8330/9145; 225 enrolled, not all-active. Five wakes 20 shops ~41650 calls /45725 writes before other demand, actual Worker CPU/account free status unverified. Stage metadata only: six primary + payment setter + seven guards missing, payment column absent; disposable PG17 delta passes 14 service-only routines, 7 guards, rollback/collision, exact hard-off denies valid order/zero rows; independent fabricated stage-shaped lifecycle and geographic price tests pass. Actual stage still missing schema; minimum shop/menu test UPDATE grants require separate least-privilege/fence review. Synthetic backup restoration passes, actual encrypted staging backup and receipt not verified. #73 OPEN, public pickup NO-GO. No Production, staging SQL writes, hosted deployment, runtime/UI, paid changes or prior draft changes.


## Lean Pickup Release — 2026-12-20 4–5 shops (draft only)
[Lean gate](docs/LOCALEATS_LEAN_PICKUP_RELEASE_20261220.md) #302 from #301, exact 08103ea49a2c1bc6eddc987a898bbec5fa543c08, runs 50639998994 PASS 259+5+4 and 50639998924 PASS 259+5. Original mounted routes/mock upstream six-minute concentrated wake 4 shops 20+5 foreground/225 enrolled: 1612/1612 requests, peak 160/332 auth/all, recovery 70/70; 5 shops 35+5: 2791/2791, peak 246/561, recovery 109/109. 225 all-active 7298 limited +285 skipped; no real capacity claim. Quote R25/R0, hard-off five pickup+one delivery paths denied, zero mutations; unchanged runtime/UI/prior tests and Customer #206. Stage still missing operational routines/payment column, 3 enabled hard-off guards, order/event/outbox counts zero; Production DB INACTIVE; Vercel projects live=false despite READY artifacts. Actual secured backup, schema/security, hosted exact pair/R0, original shared admission if distributed, GPS/FCM and controlled order acceptance remain blocked. Preserve #292 and other drafts, defer cosmetics; #73 open, no Production, hosted writes, paid action or public orders.


## Lean Pickup — 2026-12-20 original API shared admission and recovery preflight (draft only)
[Lean hosting evidence](docs/LOCALEATS_LEAN_HOSTING_RECOVERY_20261220.md), Merchant #303 from #302; tested source 8a8f4b3432b5a433ace3ec4771c04916b1db0165. Runs 50641633475 PASS Node integration + two original API Workers with actual shared SQLite coordinator (240 actor, 600 auth, 1200 all combined caps; fail-closed, strict CORS, ownership and no fallback); H2B 50641633332 259+5 PASS. Test-first RED and two fixture-correction runs retained. No UI/price/ownership/notification/limit changes. Candidate strict read-only, not deployable for write activation; mock upstream only. Actual hosted November Worker lacks coordinator; plan read HTTP 403, Vercel commercial eligibility unconfirmed, Production DB INACTIVE/stage active. Owner-only private paused backup availability and actual secure archive receipt unresolved, stage exact delta still unapplied, hosted provider/GPS/FCM/quote and actual headroom unverified. Reuse #302 tested 4–5 shop cohort; no 225 simultaneous claim. #73 OPEN, public orders NO-GO. No Production, staging SQL, hosted deployment, paid action or older draft changes.


## First pickup release — 20 December 2026
Founder-directed launch timebox. Original checked-in `public/logo.png` artwork restored in the shared brand component, with the existing width/height slots, accessible name, and original application navigation preserved. No order processing, authentication, database data, fees, notification paths, write gates or external services changed by the branding change. Release branch is based on the previously tested pickup candidate; the narrowly scoped CI build and pickup checks do not deploy or take orders. A real release is pending the credential-bound API, authenticated quotation and actual merchant/customer device acceptance. Do not claim live ordering until explicitly verified.
