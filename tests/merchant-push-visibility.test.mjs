import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const sw=readFileSync("public/firebase-messaging-sw.js","utf8");
const ORIGIN="https://dashboard.localeatssa.co.za";
const id="00000000-0000-4000-8000-000000000012", old="00000000-0000-4000-8000-000000000013";
function fixture(visible,{storageError=false,noLocks=false}={}){
 const listeners=[],alerts=[],messages=[];let state={current:{phase:"active",uid:"a",installation:id}};let backgroundHandler;
 let tail=Promise.resolve();
 const locks={request:(_key,fn)=>{const result=tail.then(fn);tail=result.catch(()=>{});return result;}};
 const tabs=[{url:ORIGIN+"/",visibilityState:visible?"visible":"hidden",postMessage:m=>messages.push(m)}];
 const self={location:{origin:ORIGIN},navigator:noLocks?{}:{locks},caches:{match:async()=>{
  if(storageError)throw Error("Unavailable");
  return state?{json:async()=>state}:undefined;
 }},registration:{showNotification:async(title,options)=>{alerts.push({title,options});}},
   addEventListener:(name,fn)=>{if(name==="push")listeners.push(fn);}};
 const firebase={initializeApp:()=>{},messaging:()=>{
  // Model SDK's auto-displayed notification payload to prove it cannot bypass
  // the early guard and reach a signed-out browser.
  self.addEventListener("push",event=>event.waitUntil((async()=>{
    const payload=event.data.json();
    if(visible)return;
    if(payload.notification)alerts.push({title:payload.notification.title,options:{}});
    await backgroundHandler?.(payload);
  })()));
  return {onBackgroundMessage:fn=>{backgroundHandler=fn;}};
 }};
 vm.runInNewContext(sw,{self,clients:{matchAll:async()=>tabs},firebase,importScripts:()=>{},URL});
 return {alerts,messages,retire:()=>locks.request("gate",()=>{state=null}),async send(payload){const pending=[];let stopped=false;const event={data:{json:()=>payload},waitUntil:p=>pending.push(p),stopImmediatePropagation:()=>{stopped=true;}};
  for(const fn of listeners){if(stopped)break;fn(event);}await Promise.all(pending);}};
}
const testPush={from:"281496568360",priority:"high",data:{type:"merchant_push_test",test_id:"fixture-1",installation_id:id}};
const orderPush={from:"281496568360",data:{type:"pickup_new_order",order_id:"fixture-order",installation_id:id}};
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
test("unknown, malformed, stale and SDK notification payloads are suppressed",async()=>{
 const f=fixture(false);await f.send({data:{type:"other",title:"Untrusted"}});
 await f.send({data:{type:"merchant_push_test"}});assert.equal(f.alerts.length,0);
 await f.send({notification:{title:"SDK notice"},data:orderPush.data});assert.equal(f.alerts.length,0);
 await f.send({...orderPush,data:{...orderPush.data,installation_id:old}});
 await f.send({...testPush,data:{...testPush.data,installation_id:undefined}});
 assert.equal(f.alerts.length,0);
});
test("signed-out browser and unsupported or unreadable durable state fail closed",async()=>{
 const f=fixture(false);await f.retire();await f.send(orderPush);await f.send(testPush);
 assert.equal(f.alerts.length,0);
 for(const options of [{storageError:true},{noLocks:true}]){
  const blocked=fixture(false,options);await blocked.send(orderPush);await blocked.send(testPush);
  assert.equal(blocked.alerts.length,0);
 }
});
test("logout and display use the same lock; already retired push cannot display",async()=>{
 const f=fixture(false);
 const logout=f.retire(),arrival=f.send(orderPush);
 await Promise.all([logout,arrival]);assert.equal(f.alerts.length,0);
});
