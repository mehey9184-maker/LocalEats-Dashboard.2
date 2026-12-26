import test from "node:test";
import assert from "node:assert/strict";
import {beginMerchantCriticalWork,merchantCriticalWorkActive,trackMerchantCriticalWork,tryBeginMerchantUpdate,merchantPickupRecoveryPending,merchantUpdateBlockReason} from "../src/utils/merchantUpdateGuard.ts";
import {applyMerchantUpdate} from "../src/utils/appUpdate.ts";
const origin="https://merchant.invalid";
test("active work and update lock exclude one another, including rejection cleanup",async()=>{
 const done=beginMerchantCriticalWork();assert.equal(merchantCriticalWorkActive(),true);assert.equal(tryBeginMerchantUpdate(),null);
 done();assert.equal(merchantCriticalWorkActive(),false);
 await assert.rejects(trackMerchantCriticalWork(async()=>{throw Error("fixture")}),/fixture/);
 assert.equal(merchantCriticalWorkActive(),false);
 const unlock=tryBeginMerchantUpdate();assert.equal(typeof unlock,"function");assert.throws(()=>beginMerchantCriticalWork(),/updating/);unlock();
 const done2=beginMerchantCriticalWork();done2();assert.equal(merchantCriticalWorkActive(),false);
});
test("all draft surfaces and unresolved commands block; an idle Overview can update",()=>{
 const base={activeTab:"dashboard",critical:false,editing:false,recovering:false,kitchenMode:false,offline:false};
 assert.equal(merchantUpdateBlockReason(base),null);
 for(const activeTab of ["menu","settings","marketing","orders","coupons"])assert.ok(merchantUpdateBlockReason({...base,activeTab}));
 for(const field of ["critical","editing","recovering","kitchenMode","offline"])assert.ok(merchantUpdateBlockReason({...base,[field]:true}));
 const storage=keys=>({length:keys.length,key:i=>keys[i]});
 assert.equal(merchantPickupRecoveryPending("owner",storage(["pickup-command:another:order","localeats_merchant_uncertain_v1:menu:[\"another\",\"shop\"]"])),false);
 assert.equal(merchantPickupRecoveryPending("owner",storage(["pickup-command:owner:order"])),true);
 assert.equal(merchantPickupRecoveryPending("owner",storage(["localeats_merchant_uncertain_v1:menu:[\"owner\",\"shop\"]"])),true);
 assert.equal(merchantPickupRecoveryPending("owner",{get length(){throw Error("storage blocked")},key:()=>null}),true);
});
test("verified waiting candidate may activate only with safe recheck and matching actual controller",async()=>{
 const c=Object.assign(new EventTarget(),{controller:null,getRegistration:async()=>reg});
 let v=0,a=0,safe=true;
 const old={scriptURL:origin+"/sw.js",postMessage(_,[p]){p.postMessage({type:"merchant-app-build",build:"old"});}};
 const staged={scriptURL:origin+"/sw.js",postMessage(m,[p]){
  if(m.type==="merchant-app-stage"||m.type==="merchant-app-build"){p.postMessage({type:m.type,build:"new"});return;}
  p.postMessage({type:m.type,status:"progress",checked:2,total:2});
  if(m.type==="merchant-verify-candidate"){v++;p.postMessage({type:m.type,status:"verified",build:"new"});}
  else{a++;reg.waiting=null;c.controller=staged;p.postMessage({type:m.type,status:"activating",build:"new"});}
 }};
 const reg={active:old,waiting:staged};c.controller=old;
 await assert.rejects(applyMerchantUpdate(c,origin,"new",()=>safe,()=>{safe=false}),/Finish the current work/);assert.equal(v,1);assert.equal(a,0);
 safe=true;await applyMerchantUpdate(c,origin,"new",()=>safe,()=>{});assert.equal(v,2);assert.equal(a,1);assert.equal(c.controller,staged);
});
test("unverified progress cannot activate or qualify as reopened",async()=>{
 const old={scriptURL:origin+"/sw.js",postMessage(_,[p]){p.postMessage({type:"merchant-app-build",build:"old"});}};
 let activates=0;const waiting={scriptURL:origin+"/sw.js",postMessage(m,[p]){
  if(m.type==="merchant-app-stage")p.postMessage({type:m.type,build:"new"});
  else if(m.type==="merchant-activate-build")activates++;
  else p.postMessage({type:m.type,status:"verified",build:"new"});
 }};
 await assert.rejects(applyMerchantUpdate({controller:old,getRegistration:async()=>({active:old,waiting})},origin,"new",()=>true,()=>{}),/could not be verified/);
 assert.equal(activates,0);
});
