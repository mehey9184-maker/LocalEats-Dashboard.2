import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {authorizedWorkerStorage, installation} from "./helpers/merchant-push-worker.mjs";
import {readFileSync} from "node:fs";
const sw=readFileSync("public/firebase-messaging-sw.js","utf8");
const ORIGIN="https://dashboard.localeatssa.co.za";
function fixture(visible){
 const listeners=[],alerts=[],messages=[];let backgroundHandler;
 const tabs=[{url:ORIGIN+"/",visibilityState:visible?"visible":"hidden",postMessage:m=>messages.push(m)}];
 const storage=authorizedWorkerStorage();
 const self={navigator:{locks:storage.locks},caches:{match:storage.match},location:{origin:ORIGIN},registration:{showNotification:async(title,options)=>{alerts.push({title,options});}},
   addEventListener:(name,fn)=>{if(name==="push")listeners.push(fn);}};
 const firebase={initializeApp:()=>{},messaging:()=>{
  // The SDK forwards data-only pushes to page listeners when any window appears visible.
  self.addEventListener("push",event=>event.waitUntil((async()=>{
    const payload=event.data.json();
    if(visible)return;
    if(payload.notification)alerts.push({title:payload.notification.title,options:{}});
    await backgroundHandler?.(payload);
  })()));
  return {onBackgroundMessage:fn=>{backgroundHandler=fn;}};
 }};
 vm.runInNewContext(sw,{self,clients:{matchAll:async()=>tabs},firebase,importScripts:()=>{},URL});
 return {alerts,messages,async send(payload){const pending=[];const event={data:{json:()=>payload},waitUntil:p=>pending.push(p)};
  for(const fn of listeners)fn(event);await Promise.all(pending);}};
}
const testPush={from:"281496568360",priority:"high",data:{type:"merchant_push_test",test_id:"fixture-1",installation_id:installation}};
const orderPush={from:"281496568360",data:{type:"pickup_new_order",order_id:"fixture-order",installation_id:installation}};
for(const visible of [true,false]){
 test("merchant test creates exactly one system alert regardless of visibility="+visible,async()=>{
  const f=fixture(visible);await f.send(testPush);assert.equal(f.alerts.length,1);
  assert.equal(f.alerts[0].title,"LocalEats notification test");
  assert.match(f.alerts[0].options.body,/No customer order or payment/);
  assert.equal(f.alerts[0].options.data.type,"merchant_push_test");
 });
 test("order alert contains no private order info and is shown once, visible="+visible,async()=>{
   const f=fixture(visible);await f.send(orderPush);assert.equal(f.alerts.length,1);
   assert.equal(f.alerts[0].title,"LocalEats · New pickup order");
   assert.equal(f.alerts[0].options.data.type,"pickup_new_order");
   assert.doesNotMatch(f.alerts[0].options.body,/fixture-order/);
 });
}
test("unknown, malformed or already SDK-displayed notifications never generate a second custom alert",async()=>{
 const f=fixture(false);await f.send({data:{type:"other",title:"Untrusted"}});
 await f.send({data:{type:"merchant_push_test"}});assert.equal(f.alerts.length,0);
 await f.send({notification:{title:"SDK notice"},data:orderPush.data});assert.equal(f.alerts.length,1);
});
