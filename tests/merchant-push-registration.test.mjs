import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const hook=readFileSync("src/hooks/usePushNotifications.ts","utf8");
const api=readFileSync("src/services/MerchantApi.ts","utf8");
const state=readFileSync("src/lib/merchantPushState.ts","utf8");
const ui=readFileSync("src/App.tsx","utf8");
const route=readFileSync("localeats-api/src/routes/pickupNotifications.ts","utf8");
const orders=readFileSync("localeats-api/src/routes/orders.ts","utf8");

test("merchant push toggle is server-confirmed enable and local disable with authenticated cleanup",()=>{
 assert.match(hook,/disablePushNotifications=useCallback\(async\(\)=>/);
 assert.match(hook,/await clearMerchantPush\(uid\)/);
 assert.match(hook,/MerchantApi\.revokePushDevice\(id,uid\)/);
 assert.match(api,/method:"DELETE",headers/);
 assert.match(route,/pickupNotificationRoutes\.delete\("\/push-subscriptions\/:installationId",authenticateFirebase/);
 assert.match(route,/\.eq\("user_id",req\.authUser!\.uid\)\.eq\("installation_id",installation\)/);
 assert.match(ui,/role="switch"/);
 assert.match(ui,/aria-checked=\{pushEnabled\}/);
 assert.match(ui,/aria-busy=\{pushBusy\}/);
 assert.match(ui,/disabled=\{pushBusy\}/);
 assert.match(ui,/void disablePushNotifications\(\)/);
 assert.doesNotMatch(ui,/To disable push notifications, please change your browser settings/);
});

test("only previously confirmed installations revalidate without permission prompting",()=>{
 assert.match(hook,/beginPushRegistration\(uid,false,isCurrent\)/);
 assert.match(state,/if \(!explicit && \(!saved \|\| !UUID\.test\(saved\)\)\) return/);
 assert.match(hook,/if\(Notification\.permission!=="granted"\)/);
 assert.match(hook,/window\.addEventListener\("focus",refresh\)/);
});

test("push payload is never treated as authoritative order details",()=>{
 assert.match(orders,/if \(!result\.replayed\)/);
 assert.match(orders,/await tryMerchantPickupPush\(/);
 assert.match(ui,/if\(!active\)return;/);
 assert.match(ui,/if\(payload\.data\?\.type==="pickup_new_order"\)void fetchOrders\(\)/);
 assert.match(ui,/setInterval\(refreshVisibleOrders, 15000\)/);
 assert.match(ui,/if \(document\.visibilityState === "visible" && navigator\.onLine\) void fetchOrders\(\)/);
});
