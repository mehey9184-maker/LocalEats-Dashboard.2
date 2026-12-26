import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('A is the original order board by default; B fixes the compact board and retains shared state',()=>{
 const app=read('src/components/OrdersManagement.tsx'),focused=read('src/components/OrdersFocusedWorkspace.tsx');
 assert.match(app,/localStorage.getItem\(ordersViewKey\)==="compact"\?"compact":"original"/);
 assert.match(app,/A · Original/);assert.match(app,/B · Compact/);
 assert.match(app,/compactAvailable&&ordersView==="compact"/);
 assert.match(app,/\{compactView \? \([\s\S]*?<OrdersFocusedWorkspace\s+fixedCompact[\s\S]*?\) : <>[\s\S]*?<h2[^>]*>\s*Orders\s*<\/h2>/);
 assert.match(app,/\)\}\s*<\/div>\s*<\/>\}\s*<div>\s*\{\/\* Cancellation reasons Modal/);
 assert.match(focused,/props.fixedCompact\?"compact"/);
 assert.match(focused,/!props.fixedCompact&&<div/);
});
test('presentation can be selected on live merchant domain without granting fake or real pickup authority',()=>{
 const guard=read('src/services/merchantPreviewSimulator.ts');
 const fake=guard.slice(0,guard.indexOf('export function isMerchantOrdersFocusedEnabled'));
 const view=guard.slice(guard.indexOf('export function isMerchantOrdersFocusedEnabled'));
 assert.match(fake,/VITE_PICKUP_ORDERING_ENABLED !== "true"/);
 assert.match(fake,/VITE_MERCHANT_FAKE_ORDERS_ENABLED === "true"/);
 assert.match(view,/window.location.hostname === "dashboard.localeatssa.co.za"/);
 assert.doesNotMatch(view,/VITE_PICKUP_ORDERING_ENABLED/);
 const actions=read('src/components/PickupOrderActions.tsx');
 assert.match(actions,/const canAct=simulated \|\| pickupOrderingEnabled\(\)/);
 assert.match(actions,/pickupPaymentConfirmationPrompt\(order,actualMethod,testShop,simulated\)/);
 assert.match(read("src/services/merchantPickupPresentation.ts"),/actually received payment at the shop/);
 assert.match(actions,/food has actually been handed to the customer/);
});
