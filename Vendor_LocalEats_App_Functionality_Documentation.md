# LocalEats Vendor App - Functionality & Architecture Documentation

## Pickup payment and menu recovery review · 28 December 2026

The local branch starts at Merchant main a62c3d2. A failed menu read offers Retry menu through the existing shop coordinator. Add stays unavailable until the menu is verified. Shop availability and pickup pauses are explained separately. Older pickup times use South African time.

Both ticket layouts distinguish an unpaid order, a pending confirmation, a paid order awaiting handover and a cancelled order. If the shop loses the payment response, staff see guidance to avoid taking money twice. The retry reuses the saved command. The shop confirms handover separately after payment. Payment history reflects the recorded state of each order.

An optional browser test exercises Customer and Merchant components through the compiled API and a disposable local database. The changes leave API runtime code, SQL, access controls and hosted configuration untouched.

## Security consolidation — 2026-12-24 (candidate; not deployed)
The repository Firestore rules now preserve protected fields against deletion, insertion and modification; remove status-only public rider-pool reads; prevent merchant changes to server-owned delivery state; limit raw rider profiles to canonical UID ownership; and bind chat roles and IDs to the canonical order and shop. Pickup continues through the authenticated authoritative API. Deferred delivery requires a separately authorized minimal offer/telemetry projection and any legacy rider-ID compatibility review before activation. Real deployed Firebase rules have not been inspected or changed: this candidate requires separate staging/deployment approval. Both HTML receipt templates encode dynamic values and use a script-disabled print iframe. Browser print queue v2 removes unowned legacy jobs, scopes new jobs to authenticated UID and exact API-verified shop, and fences stale operations; it is not encrypted-at-rest storage. Push privacy uses a durable active installation generation and rejects stale/unbound alerts; authoritative order reconciliation remains. See [the security verification record](docs/MERCHANT_SECURITY_CONSOLIDATION_20261224.md).

## Merchant menu entry shortcuts (draft)
Choose an existing or common food category from a native select, or explicitly choose Other and enter a custom name. Suggestions do not become actual filter categories until a verified save. Optional add-another mode only repeats after API confirmation, preserves shop/category, creates a fresh ID and clears item details. The menu removes selection checkboxes with no bulk action, supports one-tap clear search, and exposes keyboard-accessible quick price editing with explicit Save/Cancel, unchanged expected price and a scope guard. Availability remains a one-tap authoritative mutation with pending feedback; no live write gates change.

## Merchant theme and menu typing refinement (draft)
Dark surface aliases are rebound at the dark scope; the canvas, cards and field surfaces use warmer neutral graphite layers with readable text, paired action colors and consistent focus rings. The menu form retains authoritative save gates, now has linked labels, a full-width phone layout, accessible validation on the required name/price, and optional photo/read-only details folded together. Sample edits in the isolated fixture are memory-only and never connect to the shop API.

## Merchant order motion and type refinement (draft)
Stable order IDs and layout-position transitions animate neighboring tickets only when the actual data changes. Pending commands show a busy state; a confirmation toast/check is only emitted after the authenticated API command resolves. Founder-approved 500ms eased position transition is easier to follow; reduced motion suppresses reorder animation. Home omits the redundant View pickup orders button because the Orders tab remains available. No optimistic payment, handover, or order status. The typography preserves the original brand face, uses 12–15px high-contrast operational labels, and keeps intentional emphasis on customer names and primary actions.

## Merchant responsive navigation and order readability (draft)
All five mobile tab controls fit in equal columns at narrow widths, each with consistent rounded selected feedback, readable 11px labels, and reduced-motion support. Keep the same routes, More drawer, badges and finite alert wiggle; no duplicated navigation or perpetual pulse. Order labels wrap while prices align right, and pickup actions wrap rather than overlapping. No authoritative API, payment or ordering changes.

## Focused Merchant usability patch — 2026-12-23 (draft)
Compact empty order queues without changing state transitions or card actions; keep the four-column layout at wide desktop and retain the existing responsive lane layout with compact empty lanes. Hide duplicate bulk controls for single shops, fold manual ownership re-verification when a shop is linked, and show only incomplete setup actions. Menu filters derive from the currently loaded menu, and search names its real searchable fields. Settings switches and volume have accessible names, sidebar labels wrap, secondary notification/dashboard/menu labels use readable sizes and contrast, and push recovery distinguishes browser support/permission from verified device registration. No notification delivery, ordering, handover, payment, ownership, API or production flags are modified.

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
* **Firestore Security Rules**: Version 2 repository rules; deployed rules require independent verification. The candidate tightens several legacy relationship checks.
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
* **Read Access**: Authenticated customer reads own orders (`user_id == auth.uid`); merchant reads own shop orders (`isShopOwner(shop_id)`); riders read only assigned orders (`rider_id == auth.uid`); unassigned pool records are not readable based on status alone.
* **Update Security**: Operational transitions permitted (kitchen workflow `accepted` / `preparing` / `ready_for_pickup`) while financial fields, payment status, customer ID, and shop ID are strictly immutable, including additions or deletions (`orderFinancialsAndCoreUnchanged()`); assigned rider and delivery status also cannot be changed directly.

### 3.5 Rider Profiles Model (`/rider_profiles/{riderId}`)
* Stores courier operational fields: `id`, `full_name`, `phone`, `vehicle_type`, `status`, `is_online`, `current_latitude`, `current_longitude`, and `updated_at`.
* Stores server-managed fields: `total_earnings`, `total_deliveries`, `active_points`, `rating`, `verification_status`.
* **Candidate Private-Read Architecture**:
  * Raw profiles are read only at the authenticated rider's canonical UID document path.
  * Merchant fleet and customer tracking require a separately scoped minimal projection before future delivery activation; existing legacy full-profile queries fail closed.
  * Real deployment and legacy rider document compatibility are not verified.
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
  * `create`: Validates canonical order/shop/customer relationship and role-bound sender identity (`isValidChatSender(request.resource.data)`).
  * `update`: Strictly restricted to read-receipt timestamps via affected keys whitelist (`['is_read', 'read_at', 'updated_at']`).
  * `delete`: Blocked (`allow delete: if false;`).

---

## 4. Historical Firestore Security Ruleset (pre-consolidation; not a deployment assertion)

This listing is retained as historical context. The current candidate is `firestore.rules` in this repository. The deployed ruleset has not been reverified.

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


## Merchant owner-approved UI refinement — 2026-12-23

The founder reviewed and approved the isolated Cloudflare preview
https://ec9e50fd.localeats-ui-stress-preview.pages.dev/merchant.html. The narrow-phone fixture uses fictional orders, no production data or payments. It verifies the 320px queue, ten active plus two historical orders, local arrival age, oldest-first sorting, opt-in printing selection, mutually exclusive Current/History filters, truthful filtered empty states, folded tags, menu category choices and custom category, repeat-entry and explicit price save/cancel, hidden unavailable menu controls, dark surfaces and accessible navigation. Payment and collection remain separate, authoritative server transitions. No release flags, API endpoints, database schema or payment settings changed. The approved layout fingerprint test now locks the changed files at their newly reviewed class sequences, retaining all unchanged original fingerprints and adding checks for the extracted navigation, arrival, queue and Home components. Do not treat this UI review as independent live order or printer hardware acceptance.

## Marketing Studio draft port — 2026-12-23
Draft source integration: three approved creative tools (printable menu, scan-to-order counter sign, Discover post draft). The merchant must have API-verified ownership and approved shop status; no fictional shops or photos are embedded. Existing legacy tools are behind More tools and receive only selected verified shop data. Drafts and design preferences are scoped to account and shop on the device. Menu data is read-only; no API mutation, payment, offer activation or live post. QR uses the exact selected shop URL with standard squares and quiet zone. PDF fonts/art are local and loaded on demand; cross-origin photo fallback uses type-led artwork when export is unavailable. Prior Cloudflare rehearsal approved visually; this port requires isolated authenticated browser, real data/QR/PDF export acceptance and owner merge approval; do not deploy to Production from these tests alone.

### Marketing photo and QR refinement (preview acceptance)
Temporary image selection is an in-memory overlay only, available to the print menu, counter sign and Discover preview for the same verified shop and item. Accepts JPEG, PNG, WebP (12 MB, 40 MP input limits), detects actual raster signatures, adapts exposure and mild edge contrast, resizes to at most 1280px, re-encodes JPEG without original metadata, and never sends it to a server or writes it to storage. Original vs improved comparison is optional; malformed/huge inputs fail with guidance. Changing shop or leaving the editor discards the temporary photo. Saved post drafts retain text only for temporary photos, never the imported bytes. No fabricated menu prices or images. Low quality and very blurry photos cannot always be restored.
Branded menu QR uses high correction, four-module quiet zone, small centre LocalEats logo. Counter sign offers classic/rounded dots; exact shop URL appears in print and clickable PDF. Both variants and complete downsized signs were decoded with jsQR on the isolated fictional preview; menu QR decoded too. Phone-camera and physical print remain separate acceptance. Browser verified photo import, same-item overlay, photo removal by shop switching and 320px no horizontal overflow. A4 PDF menu and counter sign downloaded. Catchphrase explains the app and is paired with truthful availability/payment guidance. Independent design re-review still pending the reviewer's attachment quota; no production release from this evidence.

### Classic restaurant print template (preview, 2026-12-23)
Separate optional Classic restaurant style, not a replacement for the existing four templates. Merchant name leads; category headings, item names, dotted price leaders, aligned exact prices, fine inset border, a genuine optional 5.5% grayscale photo watermark, branded QR and readable shop URL. A4 menus with 18+ items use two columns, A5 uses one; paginate without shrinking text or omitting rows. In independent text-only ChatGPT design discussion the reviewer recommended a restrained editorial layout and real printed-device verification; no new visual score until reviewing actual output. The isolated 42-item demo showed two columns on desktop, one at 320px, no horizontal overflow and all 42 items; A4/A5 and long-menu PDF downloads succeeded. Sample menu QR decoded successfully. No real menu modification, publication, data write or deployment.

### Owner refinement: simple print and scan invitation
The visible website on all printable menus and counter artwork is the short www.localeatssa.co.za; place it directly under the scan-or-visit invitation. QR and PDF clickable annotations still point to the verified exact shop URL. Individual menu-item photos are removed from all printable designs, including older stored preferences. An optional single hero or faint watermark may remain, and the separate food-post tools retain their photos. This avoids extra photo processing/ink and keeps price rows clear. Browser visually confirmed sign URL placement, full sign QR decode to demo shop, zero per-item images, and both classic and expressive PDF exports.

## Merchant app-feel polish (2026-12-23, review branch)
Buttons shrink once (0.98) when pressed; disabled buttons and reduced motion do not. Dashboard, Orders, Menu and Payments reopen at their last scroll position; other tabs start at the top. The mobile More drawer also closes by dragging its handle down. No order, availability, payment or data changes. Physical Android acceptance is still outstanding.

Navigation records the outgoing scroll position before replacing a tab and keeps transient layout clamping from overwriting it, with a bounded restoration window interrupted by user interaction. Isolated Cloudflare fixture (fictional orders/menu, no live writes): exact Orders scroll restoration on visible tab clicks (1424→1424 and 488→488px); 390px mobile More drawer drag handle closes; 257/257 source/unit tests, TypeScript and full build passed. Physical-phone and actual authenticated production acceptance remain separate from this fixture.

### Orders A · Original / B · Compact (owner-directed 2026-12-23)
A defaults to the existing full cards and tools; B uses the compact kitchen board and animated filter tabs. The shop-scoped preference remembers only the display choice. Current/History is shared; switching layouts clears incompatible filters and ticket selection. Both use the same authoritative order actions and shared dialogs, while fake-order eligibility and pickup-write permission remain independent. A remains available to switch back at any time. Preview d7cf0104 tested two fictional accept actions across both views, Current/History continuity, 375px content without overflow, and choice persistence after reload. No real order or payment was created, and no live gate was changed by this test.

### 23 December 2026 – shared UX and pattern review (local candidate; not deployed)
- Orders A: selected Pending, Preparing or Ready stage displays only its matching lane; All retains the original stages and fulfilled-today lane. B remains the optional Compact presentation with the same source order records and verified transitions. Stage controls use a 44px minimum height. No order/payment/collection authority changes.
- Shared layout spacing reduces unused header rows and avoids diagnostics/help overlap without replacing the existing navigation or cards.
- Storefront uses the same category options as shop onboarding, keeps existing custom/legacy choices, and prevents saving an empty Other. Pickup storefront displays shop availability separately from ordering acceptance and does not promise delivery coverage. A missing/invalid shop pin is explicitly flagged and requires a real map selection instead of saving a fallback centre.
- Contact setup asks for the required phone only; WhatsApp is optional. Sign-in uses merchant wording.
- The changes are subject to owner visual review of six deliberate layout fingerprint differences. API/build checks and browser fixture evidence are recorded separately; no live data, deployment, or policy changes.

### 23 December 2026 – shape hierarchy follow-up (local candidate; not deployed)
- Menu product card uses a consistent 20px radius on phone and desktop, a 12px image radius and an actual 8px outer-to-image inset (concentric relationship). Previously phone outer radius 16px and desktop 32px both used 12px photos at a 17px inset. Text margin remains visually 16px; card content and menu actions are unchanged.
- Mobile navigation is an actual floating capsule with 8px lateral and safe-area-aware bottom spacing and at least 44px interactive targets. Filters stay capsule shaped, primary Add item stays a bounded 14px control, menu editor uses a 24px surface and its 12px inputs, and More sheet retains a 28px top radius.
- Shape hierarchy follows Uber Base 2.0 corner-radius/nesting principles and Material 3 card hierarchy, adapted to LocalEats rather than copying reference values. No authority, live menu operation or API changes.

### 23 December 2026 – compact visual pill follow-up (local candidate)
- Product price, availability and menu categories keep a 44px minimum clickable area separate from their 28px painted shapes (static prices 24px). Desktop selected tab uses a 28px painted highlight over a 44px minimum button. Order A/B stages and compact lane choices use the same pattern; operational order actions retain their existing sizes.
- Full-target inset keyboard outline, restrained press feedback and reduced-motion behavior remain; dark labels retain meaningful contrast. The change affects presentation only, not menu writes or order status authority.
- Isolated fixture tests at 320/390/1440px verify sizes, containment, keyboard category/price editing, long price, dark contrast and stage selection with zero external calls. Source fingerprints remain unchanged pending owner visual review.

### 23 December 2026 – contextual notice width follow-up (local candidate)
- The closed-store warning is an in-flow, content-fit notice under the header, with full warning meaning and a 44px minimum Go online now action. No fixed full-width bar or overlapping navigation. The existing verified availability callback remains authoritative; opening a shop does not claim pickup is enabled when its flag is off.
- Order safety guidance is content-fit, capped at 42rem on desktop, wraps on phones, and retains its full safety wording; dashboard unverified read notice uses the same max width. Header availability and connectivity retain 44px minimum targets with 28px inner visuals.
- The five-destination floating mobile capsule is capped at 360px with at least 8px lateral gutters. All labels and 44px minimum targets are maintained; desktop navigation is unchanged in structure.
- Fictional closed/open flow and order guidance verified at 320/390/768/1440px with no outside calls; no live writes or authorization changes.
- Order sort Date, Price and Order ID controls also use the 28px painted/44px hit-target pattern; sorting and direction stay intact, with a clear pressed state and no oversized active scale.

### 24 December 2026 — installed release identity (candidate, not deployed)

Merchant Settings displays the package-backed app version. The first recorded release patch is `1.0.1`, based on existing `1.0.0` package metadata. New entries in `release-history.json` record only actual changes; see [versioning policy](docs/APP_RELEASE_VERSIONING.md). This local label does not replace exact build identity, alter release gates or initiate a request.

### 24 December 2026 — Backender API reliability candidate (isolated, not deployed)

- The normal API test command cleans generated output, compiles, and verifies that every source test has a corresponding discovered compiled test. It does not depend on a manually maintained file list.
- Public shop lists and individual menus verify complete query results; an incomplete or unknown-count result returns a recoverable non-cacheable error. The bounded menu-batch fallback remains intact, and checkout retains server-authoritative pricing and eligibility.
- Merchant Accept and Ready share typed route registration; each still executes its original authorized, revision-controlled action. No database migrations or operating flags changed.
- Evidence: 329 isolated API tests across 44 files, plus 8 linked notification regression tests. Exact-count database cost has not been measured. This source candidate is not a release of the separately deployed API; compare live version compatibility before any rollout.

### 24 December 2026 — Backender Merchant frontend candidate (isolated, not deployed)

- The header reflects recent authoritative Merchant shop and order reads, not a simulated WebSocket or the legacy Firestore shops probe. Offline, pending verification, failed order synchronization, verified shop and recently verified orders are distinct. Order successes age out after 30 seconds, shop verification after 60 seconds; a failed inbox read remains degraded when changing tabs. Retest uses the same shop resolver and order refresh; the diagnostics page does not auto-probe the legacy bridge. Two separate 60-second legacy read timers are removed; actual cloud request/billing changes have not been measured.
- Single and batch HTML receipts share one renderer and sandboxed iframe lifecycle. Escaping, 58/80mm width, batch page breaks, and the prior clipboard fallback remain. A failed document setup now removes its iframe as well. No order/payment authority changes.
- Menu editor shares the App's verified shop-scoped snapshot and 120-second visible refresh policy instead of performing a second catalog read and timer. Confirmed Merchant API events refresh the common snapshot; stale/mismatched scopes remain hidden. Six unused editor props/callback arguments were removed. Detached scanner/address components and future Rider code are retained pending explicit feature-intent review; no bundle saving is claimed for already unreachable modules.
- Isolated preview uses synthetic menu/order data only, no backend or printer access. Physical printing and hosted pickup verification remain release checks. No live order, database or configuration changes.

## Merchant Storefront authority repair (H04)
Storefront remains an inspection screen backed by the verified merchant shop record. It no longer writes Firestore, compatibility database records, cached shop mutations, test follows or photo uploads. All profile fields are read-only, selection controls and Save are disabled, and recorded shop status is not an ordering-readiness claim. Missing coordinates/hours remain unknown. The stored pin can be inspected on a non-draggable map when valid. The dashboard opening/periodic timestamp heartbeat no longer writes shop data or claims it has verified ordering availability. Editing remains unavailable pending a separately verified authoritative server contract; no flags, schema, live data or ordering activation changed.

## 2026-12-25 Merchant High-priority reliability candidate (isolated; not released)
H01: optional browser preference storage failures are not authentication failures. Firebase provider identity and API-owned shop remain the authority, and cached identity cannot restore access. Read-only account details and signup route (H05) deliberately do not attempt the unsupported profile write; owner can continue to dashboard. H02: merchant inbox has a 12-second deadline including auth, transport and parsing; scope changes and expired reads cannot apply; failed refresh preserves the last verified same-shop list and a usable Retry. H03: the actual shared shop lookup is bounded and releases its generation; a fresh Retry starts a new read. H04: no idle legacy heartbeat mutation or misleading availability claim; storefront shows verified record read-only until a supported authoritative write contract exists. H06: menu/photo/availability writes bound token, transport and body; before dispatch reserve scoped recovery marker in session storage without raw form/photo data. On unknown outcome no automatic repeat; fresh verified read reconciles, or remains held for support. Server CAS/gates remain; cross-tab/device durable proof requires an authoritative receipt contract. H07: low-accuracy, stale or denied GPS cannot confirm a shop pin; manual map selection and explicit confirmation with typed address preservation. H08: verified static two-build staging, waiting-worker explicit update, critical-work and unresolved-command guards, exact-build reopening and previous locally retained verified snapshot recovery only when one exists. Not a server rollback or a guarantee about a device's first capable upgrade. No production config, writes, hosted SQL, rules, actual notifications, orders, payments or delivery activated. See dedicated H02/H07/H08 documents for isolated evidence.

## 2026-12-26 Merchant Medium reliability candidate (isolated; not released)
M01/M02 serialize auth provider actions, retain entered details, field-level error guidance/focus and existing provider password floor; M03 already handled by H01. M04 re-verifies mapped shop before each explicit setup attempt, reuses unchanged successfully uploaded photo within wizard memory, same-session ownership/deadline and no automatic replay; required actual photo remains (API policy). M05 already bounded by H07. M06 verified return not stale current shop; M07 SA civil week/date and explicitly loaded inbox subset, CSV cannot claim complete sales; M08 shop availability separate from ordering activation; M09 menu filter/focus and truthful confirmed-write versus refresh state. M10 bounded history/payment coverage and Johannesburg dates; M11 independently fresh/stale notification panel and retry (panel currently has no ordinary opener; no duplicate bell added); M15 no printing stale or unverified rows, scope-checked current receipt regeneration. M12 neutral marketing copy unless owner selects verified actual catalog item; no fictitious price or location or external messages. M13 draft pickup/pay-at-shop disclosure for qualified South African legal review, not legal compliance certification. M14 actual H08 static release preserved through HTTP 503/maintenance response; no duplicate runtime change. No production, API backend, DB/SQL, public orders or real notifications/printing changed. Cross-device setup/ambiguous-upload durability, real hosted/device acceptance and legal review remain separately gated.

## 2026-12-26 Merchant final six-item review (isolated candidate)
L01–L03: auth password controls have a 44px keyboard-accessible toggle and stable pressed state; recorded existing-account provider errors present a direct sign-in recovery action; decorative remote backgrounds are removed without changing the brand or provider requirements. L04: prepared notification summary uses a native named modal, explicit close, Escape and focus restoration; no live navigation entry added. L05: error recovery retains account, session and pending action records; only the former named display caches can be refreshed, with plain-language support details instead of raw error traces. Reload does not prove an uncertain operation succeeded. L06: legacy offline review uses an IndexedDB count only, event/focus/visibility refresh and a 60-second visible fallback, serialized reads and explicit unavailable state. Legacy replay remains prohibited. No API, database, activation, real account, order, notification or payment changes; cross-device authority and real hosted checks remain gated.

## 2026-12-26 Merchant privacy hardening candidate (Preview only)
- Browser build no longer substitutes private AI/server map credentials; public browser source maps are not generated. The dormant menu scanner has no ordinary navigation entry and remains unavailable, with manual Menu editing as the supported path. No camera, upload, client AI prompt, AI credential or legacy scanner writes occur if that retained component is mounted.
- Browser automatic Sentry/replay and direct error-table telemetry are disabled. Local diagnostics retain at most 20 category-only notices in the current tab; old diagnostic storage is discarded without reading its payload. Explicit user-copy report omits raw exceptions, identifiers, URLs, user agent, and media. Existing shop/order verification and recovery still run. Production minification removes direct console log/info/warn/error/debug calls while preserving argument side effects; high-risk identifier/URL logs are source-redacted.
- No backend, database, deployment environment, actual order, notification or payment changes. Existing API authorization and launch gates remain in place.

## 2026-12-26 checkout compatibility rehearsal (isolated, no deployment)
Rebased the previously reviewed High-only API recovery and active-pickup contract onto the checked Merchant privacy branch, preserving existing launch and authorization gates. The durable reservation and receipt migration remains under `supabase/drafts/`; the optional active lookup index also remains review-only. A new loopback-only contract rehearsal uses the checked Customer and Merchant adapters, mounted API, and disposable PostgreSQL 17.12 with fixture authentication and database transport; no hosted credentials. It verifies lost response, fresh-device receipt recovery, same-key repeats, authoritative quote and price change, explicit discard/acknowledge, Merchant Prepare/Ready/payment/collection, cash and physical card confirmation, active tracking and failure recovery. This is checkout compatibility only, not support/notification activation or production authorization. Web and database production settings stay untouched; approved staging schema/permission parity and a supervised real pickup are distinct gates.

## 2026-12-26 Merchant static update manifest correction (prepared; not released)
The hosted Merchant service worker contained duplicate, identical revisions for the two generated PWA icons because both Vite PWA manifest and precache inputs contributed them. Initialization rejected its manifest before installation. Normalize identical static paths/revisions before verification; reject conflicting revisions and preserve the same verified-file, size, and activation safeguards. No business data, API, database, release flags or UI changed.


## LE-UX-M01 — Founder clarity and accuracy (draft, 2026-12-26)

Live v1.0.5 audit (My-Kota test account), base main 49a990d. Owner approved one coordinated draft preserving design and security. Apply the **See it. Understand it. Use it.** principle in AGENTS.md. Home retains its four factual cards, Simple/Detailed selection and export; removes the redundant analytics upsell and potentially misleading prior-day trend on a bounded inbox. Wrap summary values; use South African time for greeting and recorded update. Make the availability action clear without implying ordering is enabled. Orders retains A Original/B Compact, kitchen/history, sorting, print, simulated-vs-real separation, actual transition and retry logic. Labels and action contrast improve; acceptance still starts preparing, and payment and handover remain separate. Menu still uses the same editor and category/price/availability operations; copy is concise. Marketing preserves its visual print studio, removing only the duplicated instruction. Riders stays deferred. Settings calls the existing read-only Shop profile a view, not an edit; hours remain read-only. Payments displays order payment facts as not independent proof, with the notice specific to pickup payments. Subscription section shows the verified current plan/expiry where available and the planned single monthly subscription after the free introductory period, not the old proposed R199/R399/R499 cards. The historic proposal remains in documentation; no billing activation, price commitment or status/expiry entitlement changes. See tests/merchant-clarity-browser.mjs for the isolated workflow.

Local verification: Node v24, 358/358 Merchant tests (API build prepared for the existing offline recovery cross-test), 20/20 focused pickup tests (part of the full suite). Chromium fixture at 320/390/1440px verified Simple/Detailed, A/B layouts with write gate off, Add item/Cancel, confirmed-vs-unconfirmed payment labels, one proposed subscription, read-only hours, and no page-level overflow; zero network writes, one external resource request blocked per viewport. Existing medium browser checks at 320/390px passed verified sync, menu search/category/price focus and mocked price save, SA payment dates, stale notification recovery and stale print blocking. All test data fictional; no live application access during implementation. Original release gates are unchanged; the new branch is explicitly excluded from automatic Merchant and API Vercel deployment. Physical-phone, merchant usability and actual order lifecycle acceptance remain unverified; owner must approve any later deployment.

## 2026-12-26 pickup rehearsal clarity correction (candidate)
The saved pickup ticket now displays the item quantities from the validated order snapshot rather than a flattened product name. It labels the exact named test shop (presentation only; never permission), differentiates browser sample cards and saved test orders, uses a visible South African time label and Earlier order marker, and shows most recent Ready tickets before older ones by default while retaining oldest-first pending and preparing priority. Fulfilled today is based on collection completion/update time in Johannesburg rather than browser-local creation date and excludes cancellation. Payment/handover confirmation on the named test shop is described as simulation, with no customer calls from test-shop cards. A handover retry identifies its exact original order; no authority or retry semantics have changed.

The foreground Customer alert correction is coordinated separately. Existing API and SQL only authorize Ready notification delivery: acceptance events have no recipient UID, the event/outbox constraints and triggers prohibit accepted notification work, and claim/sendability currently fence Ready. Background acceptance needs a separately reviewed draft migration, API compatibility, and disposable staging verification. Do not activate or backfill accepted alerts on this release. Preserve existing Ready jobs, lease/token fencing, account ownership and all pickup write gates.

### Merchant QA targeted refinements (2026-12-26, candidate v1.0.7)
- The existing Queue status filter is the single active stage filter. **All** shows populated stages in the stacked mobile kitchen queue, including the exact order after acceptance and Ready transitions; desktop retains four columns, and deliberately chosen stage filters remain restricted. No change to ordering or sorting commands.
- Both ticket styles show **Customer chose** while unpaid and **Paid by** once the server has recorded the actual payment method. The source API's single field is overwritten by the recorded actual method; no prior-method claim is made after payment. Missing methods are explicitly unavailable. Confirmation states exact saved order reference, server-authoritative total and actual cash/card-machine method, and warns if it differs from the customer choice. The owner may confirm a different actual method without changing server rules. TEST SHOP and browser samples remain visibly simulated. No real payment charge is performed.
- History shows the recorded method and Johannesburg collection timestamp only for a verified paid, revision-four terminal pickup, from valid completed_at or the immutable terminal updated_at. Other or missing timestamps are not invented. Existing payment and physical handover are still distinct commands; authentication, command IDs/revisions, recovery, pickup write gates and server behavior unchanged.
- Cloudflare QA artifact is built with isolated browser-only fixture adapters, no live service credentials or network writes. This is candidate preparation only; no merge, activation or Production deployment.
- Local verification against exact base `8b00426b515a5dcfb4bd838070337a65814a7030`: prior QA browser reproduced invisible Preparing lane at 320px while All selected. Updated QA browser at 320/390/1440px confirmed the full cross-tab simulated pickup flow, selected/actual cash and card machine, cancelled mismatch confirmation preserving unpaid revision, distinct handover, correct quantity and authoritative amount, history timestamps, no external requests or network writes. Full local root tests 365/365; TypeScript check, production build, unchanged API compilation and lint (0 errors, 30 warnings) passed. This evidence is synthetic only; live GPS, actual hardware payment, background push and hosted lifecycle remain outside this approval.

### Dashboard update dialog (2026-12-26; v1.0.8 candidate)
- The compact **Update available** notice opens an accessible responsive dialog even when Orders or other protected work is active. The dialog alone offers **Update now / Later** and explains the existing block reason. Later returns to the exact current screen and restores keyboard focus to the notice; Escape behaves the same. The native modal keeps the underlying notice inert while open. Dismiss remains version-scoped. No auto-navigation or auto-reload occurs from opening the notice.
- The existing `merchantUpdateBlockReason`, critical-work lock, `applyMerchantUpdate`, verified-cache worker checks, additional-tab refusal and final selected-controller check are unchanged. Only explicit safe confirmation may enter that path; failed verification shows retry/close, without releasing any business mutation.
- Progress uses only bounded checked static-file counts and percentage, not installation progress. Unknown counts show a waiting status; 100% files checked does not mean update complete. Reduced-motion users do not receive status slide animation. Reopening still waits for the verified target worker and final safe guard.
- Immediately before authorized reopening a same-tab, short-lived, non-sensitive source/target build marker is stored in sessionStorage. On reopening the exact running build must match both marker target and actual selected root worker before showing the bundled current version's release-history notes. Invalid, mismatched, expired and successfully consumed markers clear; cancelled or failed reopening clears them. Browser storage cannot authorize activation or create a success claim. No hosted settings or database changes.
- Isolated before/after preview uses the original inline notice and progress UI for Before and the actual new presentation components for After with synthetic callback counts and failure scenarios. No service worker, network mutation, account or real data is used in the preview. The actual staged service-worker browser rehearsal separately checks unsafe-state refusal and verified activation/rollback with synthetic loopback files. No production deployment or order enablement.

## Marketing print and Discover approval — local integration 2026-12-27

Local review branch based on Merchant main `568bd2f3fd8babfd905052df650e5791f623d7ea`. Approved creative design changes are applied to the actual Marketing Studio, not the Cloudflare fictional routing fixture. Classic restaurant is the initial menu style; existing saved styles, shop scope, menu filtering, photo options, A4/A5 and draft-only Discover controls remain. Both menu PDF renderers use a 40 mm high-correction dotted QR, text-first item/price layout, full-width readable exact shop-address fallback and capacity-aware pagination. The sign defaults to dotted QR and remains switchable to plain classic squares; scan-to-menu language does not promise ordering. QR centre artwork is constrained to a small data-only square; when longer addresses introduce a central alignment pattern, the logo moves to the nearest safe square or is omitted when no safe position exists. Reserved modules and four-module white quiet zone remain intact. Both digital links and printed fallback use the selected shop's exact canonical `https://www.localeatssa.co.za/?shopId=...` destination; query encoding and bounds match Customer entry. No fictional paths or demo shops shipped. Discover selector and card use the same R-prefixed two-decimal formatter. The preview-only fake menu link was not ported; Discover remains a draft with illustrative customer action and no publication or sends. Legacy More tools retain the cloche design and now use the same shop-specific printed and PDF link. Local validation only; physical printed Android/iPhone scan, actual approved-shop browsing after scan and owner release remain pending. No API, database, production deployment or ordering permissions changed.

## Pickup-first reconciliation — 2026-12-27 (local only)

Base main `568bd2f3fd8babfd905052df650e5791f623d7ea`; marketing source `17e46e553d9bd060ccec69d48d2844a6676d1845` integrated unchanged as a separate local commit. Selectively port review `0655eb34f804fabe45ff6461737f503bd8a019c2`: lazy load the remaining sign-up, profile, onboarding, store and optional diagnostic/legal panels without changing the existing approved class layout sequence; use packaged Leaflet marker images and remove the missing decorative map background reference. Keep the current complete verified service-worker precache, update guard, offline recovery and approved manifest. Defer jsPDF on the legacy counter sign and table-tent exporter; the counter-sign generation fence discards an import that settles after the shop/QR/selection changed or unmounted. QR links, print pagination and draft-only post labels remain as in the separate marketing integration.

For orders, a successful authoritative command invalidates any older in-flight read for the same context and obtains a new read; no replay, no changed command protocol. Explicit 401/403 inbox denial clears rows; duplicate IDs reject the snapshot. Transport timeout, token/body and same-context generation checks remain unchanged. Order/menu UI scope uses the exact JSON tuple of UID and shop ID to avoid delimiter collisions; the existing verified ownership registry is extracted into a pure module and uses exact string identifiers, no numeric alias. Shop polling pauses when offline and online recovery retries failed shop verification. Preserve current menu read proof and revision cache, active tab gating, authenticated mutation locks, uncertain write recovery and order/payment/handover receipts. Do not replace the current editor with the review's SQLite local-only rehearsal. That rehearsal, the older payment-report prototype, private credentials, manual chunks and precache exclusions are not integrated. No backend, SQL, production, pickup activation, rider, subscription, or publication changes.

## Supplied QR artwork style review — 2026-12-27 (local candidate only)

The uploaded four-variant artwork encodes the general LocalEats homepage, not an owned shop. Merchant menu and counter sign generation must continue to encode the exact API-verified shop link, never the supplied static bitmap or SVG. This local style candidate adds optional warm orange dots and dark minimal squares with the existing small approved brand icon, retaining four quiet modules, H correction, reserved-module protection, high-contrast default and classic fallback. Larger decorative logos are not imported. The printable-menu preview and PDF export suppress older QR images after a selected style or shop URL changes. No API, database or publication behavior is changed. Owner reported successful phone scans of all four original homepage PNGs; printed-size scans, generated shop-specific scan acceptance and fresh full-app build remain required.

### Merchant Orders isolated acceptance repairs — 2026-12-27
A Original and B Compact keep their existing card, stage, history, tool and branding layouts. While an account/shop-scoped verified inbox is being revalidated, the previously mounted workspace is hidden behind the original loading skeleton (fresh actions and exports are guarded), so Compact search, sorting, stage, expanded-ticket and paging state are not reset by a transient invalidation. A scope change remounts the entire workspace. A failed read can display last confirmed rows only under existing warning and ownership rules; pickup controls block new commands until a fresh verified read. The existing authenticated, exact-command retry remains available for an unresolved request on its own order; no automatic replay or authority changes.

Orders spreadsheet export now serializes correctly quoted CRLF rows with spreadsheet-formula neutralisation, nullable address/city, SAST timestamps and the filtered selection. B includes the fulfilled-today lane only when visible and matching search, never exports browser-only samples, and uses matching lane counts; backup is the currently loaded verified shop inbox, not a complete historical database backup. Read failure or unavailable shop disables both export controls. Production flags, receipt verification, pricing, payment/handover separation, and server data remain unchanged. Review/test only; no deployment or main changes.

## Final pickup-first release candidate — 2026-12-27 (local only)
Version 1.0.9 records the combined reviewed improvements, with an explicit no-auto-deployment guard for review/final-pickup-merchant-20261227. No feature flag, API deployment, database, or activation scope changes. Full exact-head CI and connected rehearsal remain release gates.

## Supervised first-vendor gate — 2026-12-27 (local candidate; OFF)
An explicit server-only vendor pickup pilot can select exactly one real shop ID and one consented authenticated customer UID, instead of the original My-Kota test pair. The global write pause remains required; no public-order permission, checkout pricing, payment/collection ownership, database or UI feature gate is broadened. See docs/PICKUP_VENDOR_PILOT_GATE_20261227.md for exact restrictions, isolated tests, rollout and emergency pause sequence. No live activation authorized.

## Merchant menu scope and wide-screen navigation hotfix (2026-12-27, isolated v1.0.10 candidate)
The v1.0.9 App producer switched to an exact JSON tuple for the verified UID/shop ID but the Menu editor still used a colon-delimited key. A returned ready or failed snapshot was therefore rejected as a mismatched scope, leaving the editor on Checking/Loading menu indefinitely. Both now use one canonical tuple helper, preserving permission checks, exact identity, request deadlines, no cross-shop data and authoritative mutation/recovery. The original `/logo.png` browser favicon is restored; existing generated 192/512 PWA artwork and manifest remain unchanged, with an Apple touch icon reference. Desktop-only breakpoints enlarge icons and text and use available wide navigation space; phone markup and behavior unchanged. No API code, production database, menu data, payment/order guard or feature flag changes; review branch explicitly disables auto-deployment for both projects.


## Mobile Settings and temporary shop verification recovery (2026-12-28)
Mobile Settings opens a vertical list of the existing four categories; selecting one opens its panel with an All settings button. Desktop remains a sidebar. Original icon glyphs, sizes and colours remain unchanged. Verified signed-in merchants can enable order alerts directly from the Dashboard. Sound alerts are on unless explicitly disabled; background alerts are registered only after the user grants browser permission and the API confirms the account-bound device. Chrome may add its own Unsubscribe action to the OS notification and can revoke site permission; do not disguise or override that control. A transient shop GET can retry once inside the existing deadline, with no retry of auth denials, rate limits or Retry-After responses; a persistent failure still locks protected operations. Loading and error copy uses plain language and does not expose provider names. The observed hosted Supabase JWT issued-at-future rejection is a provider/credential timing symptom requiring separate diagnosis, not permission to weaken ownership or token checks.

### Compact mobile Orders v2 — 28 December 2026 (isolated review)
Founder supplied the independently designed compact handoff and requested brand-correct colors and meaningful New/Preparing/Ready stages. The actual Merchant candidate ca7b74d0 is the base, not the fixture code: mobile Compact uses a one-line toolbar, choice/refresh/sort inside Tools, orange New / blue Preparing / green Ready, text and counts, a visible global pause with explanation, concise actual order cards and visibly separate cash/card vs handover controls. A Original and desktop layout remain in place. Completed orders are excluded from mobile active board and matching CSV, but remain available in History; backup stays explicitly loaded inbox. Preparation instructions remain on the ticket, and full reference/time/contact are accessible through Details. Only duplicate pause copy is visually compressed; stale, uncertain payment, and handover warnings remain. Actual API handlers, write flags, authority and confirmations unchanged. Cloudflare preview 3f3631b6; 36/36 targeted tests, TypeScript and build passed. Browser verified 320x740, 390x844, 1363 desktop, light/dark, stage filter, search, History, sorting, Details with disabled real actions and fictional notes. Founder approved Compact v2 for existing Merchant draft #339 at 22:39 SAST; only the three exact Orders layout fingerprints are updated. The separate App Settings/alert fingerprint still requires visual acceptance. No merge or production activation. Physical device/payment acceptance still pending.

### Merchant Settings directory — local review candidate (2026-12-28)
The founder's mobile Settings concept groups verified shop identity/hours, app preferences, account, help/support and privacy; original desktop sidebar/brand remain. Notifications prioritise actual device push status and explicit consent, retain existing send-test and browser-only checks, group local sound volume and reveal existing melody choices on demand. Appearance and language are distinct details; sign-out, account view-only, payments and support route existing handlers. Shop status remains distinct from pickup eligibility. No new availability, payment, rider, registration or authorization path. Owner approved exact isolated Cloudflare preview e9e790be on 28 December at 23:42 SAST for this existing draft only. App layout fingerprint 503/6d03f00d is recorded; production, ordering activation and real device push remain separate gates.
