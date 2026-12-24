import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import vm from "node:vm";
const sw=readFileSync("public/firebase-messaging-sw.js","utf8"),app=readFileSync("src/App.tsx","utf8"),nav=readFileSync("src/hooks/useAppNavigation.ts","utf8");
test("new order click opens Orders, test click remains normal dashboard",async()=>{
 const handlers={},opens=[],posts=[];const installation="00000000-0000-4000-8000-000000000002";
 const ctx={URL,self:{location:{origin:"https://dashboard.localeatssa.co.za"},navigator:{locks:{request:async(_key,fn)=>fn()}},caches:{match:async()=>({json:async()=>({current:{phase:"active",uid:"owner",installation}})})},addEventListener:(name,fn)=>handlers[name]=fn},clients:{matchAll:async()=>[],openWindow:async u=>opens.push(u)},firebase:{initializeApp:()=>{},messaging:()=>({})},importScripts:()=>{}};
 vm.runInNewContext(sw,ctx);
 const click=async type=>{const all=[];handlers.notificationclick({notification:{close(){},data:{type,installation_id:installation}},waitUntil:p=>all.push(p)});await Promise.all(all);};
 await click("pickup_new_order");await click("merchant_push_test");
 assert.equal(opens[0],"https://dashboard.localeatssa.co.za/?tab=orders");assert.equal(opens[1],"https://dashboard.localeatssa.co.za/");
 assert.match(app,/merchant-pickup-order-push"\)\{setActiveTab\("orders"\)/);
 assert.match(nav,/get\("tab"\)==="orders"/);
});
