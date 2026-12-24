import "./merchant-push-signout.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8");
const api=readFileSync(new URL("../src/services/MerchantApi.ts",import.meta.url),"utf8");
const pickup=readFileSync(new URL("../src/components/PickupOrderActions.tsx",import.meta.url),"utf8");



test("Ready but unpaid is not presented as a paid sale or completed handover",()=>{
 assert.match(pickup,/status==="ready_for_pickup" && order.payment_status==="unpaid"/);
 assert.match(pickup,/Ready · awaiting actual payment at the counter/);
 assert.match(pickup,/Do not mark Collected or count this as revenue until payment/);
 assert.match(pickup,/status==="ready_for_pickup" && order.payment_status==="paid"/);
 assert.match(pickup,/Paid · Awaiting handover/);
 assert.match(pickup,/Confirm the food has actually been handed to the customer/);
 assert.doesNotMatch(pickup,/setInterval\(/);
 assert.doesNotMatch(pickup,/auto.*cancel.*unpaid/i);
});

test("pickup chat is not misrepresented as working while secure order chat is unavailable",()=>{
 const orders=readFileSync(new URL("../src/components/OrdersManagement.tsx",import.meta.url),"utf8");
 assert.match(orders,/disabled=\{isPickupOrder\(order\)\}/);
 assert.match(orders,/Pickup chat is not yet connected/);
 assert.match(orders,/chatOrderId === order.id && !isPickupOrder\(order\)/);
});
