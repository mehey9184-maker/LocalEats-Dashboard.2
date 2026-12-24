import test from "node:test";
import assert from "node:assert/strict";
import {createMerchantPushSession,retireMerchantDevice,isMerchantPushScopeLocallyBlocked,merchantPushIntentGeneration} from "../src/services/merchantPushSession.ts";

function fixture(){
 let state;let n=0;let tail=Promise.resolve();
 const retired=[];const closed=[];
 const session=createMerchantPushSession({
  mutate:async fn=>{
   const next=tail.then(async()=>{const update=fn(structuredClone(state));if(update.next)state=structuredClone(update.next);return update.value;});
   tail=next.catch(()=>{});return next;
  },
  uuid:()=>`00000000-0000-4000-8000-${String(++n).padStart(12,"0")}`,
  clearConsent:uid=>{closed.push(uid)},saveConsent:()=>{},
 });
 return {session,retired,closed,state:()=>state};
}
const scope={uid:"a",sessionId:"login-1"};
const later={uid:"a",sessionId:"login-2"};
const other={uid:"b",sessionId:"login-3"};
const yes=()=>true;
test("offline signout durably fences late PUT completion and same-session tabs",async()=>{
 const f=fixture(); const first=await f.session.begin(scope,true,null,yes); assert.ok(first);
 await f.session.retire(scope,true);
 assert.equal(await f.session.reserved(first,yes),false);
 assert.equal(await f.session.activate(first,yes),false);
 assert.equal(await f.session.allowed(scope.uid,first.installation),false);
 assert.equal(await f.session.begin(scope,true,null,yes),null);
 assert.deepEqual(await f.session.retiredFor(scope.uid),[first.installation]);
 const next=await f.session.begin(later,true,null,yes);
 assert.notEqual(next.installation,first.installation);
 assert.equal(await f.session.activate(next,yes),true);
 assert.equal(await f.session.allowed(later.uid,first.installation),false);
 assert.equal(await f.session.allowed(later.uid,next.installation),true);
});
test("only explicitly enabled or previously active installations reconcile; no implicit opt-in after logout",async()=>{
 const f=fixture();
 assert.equal(await f.session.begin(scope,false,null,yes),null);
 const enabled=await f.session.begin(scope,true,null,yes);
 assert.equal(await f.session.allowed(scope.uid,enabled.installation),false);
 assert.equal(await f.session.activate(enabled,yes),true);
 assert.deepEqual(await f.session.begin(scope,false,enabled.installation,yes),enabled);
 await f.session.retire(scope,false);
 assert.equal(await f.session.begin(scope,false,enabled.installation,yes),null);
 const fresh=await f.session.begin(scope,true,null,yes);
 assert.ok(fresh);assert.notEqual(fresh.installation,enabled.installation);
});
test("switching accounts invalidates previous binding and stale acknowledgement",async()=>{
 const f=fixture();const a=await f.session.begin(scope,true,null,yes);
 await f.session.reconcile(other,yes);
 const b=await f.session.begin(other,true,null,yes);
 assert.equal(await f.session.activate(a,yes),false);
 assert.equal(await f.session.activate(b,yes),true);
 await f.session.retire(scope,true);
 assert.equal(await f.session.allowed(other.uid,b.installation),true);
 assert.deepEqual(await f.session.retiredFor(scope.uid),[a.installation]);
 await f.session.forgetRetired(scope.uid,a.installation);
 assert.deepEqual(await f.session.retiredFor(scope.uid),[]);
});
test("late account callbacks cannot introduce a new registration",async()=>{
 const f=fixture();
 assert.equal(await f.session.begin(scope,true,null,()=>false),null);
 const existing=await f.session.begin(scope,true,null,yes);
 assert.equal(await f.session.activate(existing,()=>false),false);
 assert.equal(await f.session.allowed(scope.uid,existing.installation),false);
});
test("legacy acknowledged device is rotated once; old server messages remain fenced",async()=>{
 const f=fixture(),legacy="11111111-1111-4111-8111-111111111111";
 const active=await f.session.begin(scope,false,legacy,yes);
 assert.ok(active);assert.notEqual(active.installation,legacy);
 assert.deepEqual(await f.session.retiredFor(scope.uid),[legacy]);
 assert.equal(await f.session.activate(active,yes),true);
 assert.equal(await f.session.allowed(scope.uid,legacy),false);
});

test("late PUT cleanup is retained after an earlier successful DELETE",async()=>{
 const f=fixture(),pending=await f.session.begin(scope,true,null,yes);
 await f.session.retire(scope,true);await f.session.forgetRetired(scope.uid,pending.installation);
 // Network acknowledgement from a retired generation cannot reactivate and
 // must leave that installation awaiting another owner-scoped revocation.
 assert.equal(await f.session.activate(pending,yes),false);
 await f.session.retireCandidate(pending);
 assert.deepEqual(await f.session.retiredFor(scope.uid),[pending.installation]);
});

function mockUnavailableStorageBrowser(registration){
 const descriptors={};
 const storage=new Map();
 const values={navigator:{serviceWorker:{getRegistration:async()=>registration}},window:{},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}};
 for(const [key,value] of Object.entries(values)){descriptors[key]=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{configurable:true,value});}
 return ()=>{for(const [key,descriptor] of Object.entries(descriptors)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}};
}
test("unsupported persistence with no existing FCM worker never blocks logout",async()=>{
 const restore=mockUnavailableStorageBrowser(undefined);
 try{const gen=merchantPushIntentGeneration();await retireMerchantDevice(scope,true);assert.equal(merchantPushIntentGeneration(),gen+1);assert.equal(isMerchantPushScopeLocallyBlocked(scope),true);assert.equal(isMerchantPushScopeLocallyBlocked(later),false);}
 finally{restore();}
});
test("unavailable persistence removes an existing dedicated subscription before logout",async()=>{
 const calls=[];const notice={data:{},close:()=>calls.push("close")};
 const registration={pushManager:{getSubscription:async()=>({unsubscribe:async()=>{calls.push("unsubscribe");return true;}})},getNotifications:async()=>[notice],unregister:async()=>{calls.push("unregister");return true;}};
 const restore=mockUnavailableStorageBrowser(registration);
 try{await retireMerchantDevice(scope,true);assert.deepEqual(calls.slice(0,3),["unsubscribe","close","unregister"]);}
 finally{restore();}
});
test("unavailable persistence and failed unsubscribe are not reported as secure logout",async()=>{
 const registration={pushManager:{getSubscription:async()=>({unsubscribe:async()=>false})},getNotifications:async()=>[],unregister:async()=>true};
 const restore=mockUnavailableStorageBrowser(registration);
 try{await assert.rejects(retireMerchantDevice(scope,true));}
 finally{restore();}
});
