import test from "node:test";
import assert from "node:assert/strict";
import {evaluatePickupTiming, type PickupTimingSnapshot, type TimingReceipt} from "./pickupNotificationTiming.js";
const M=60_000, t=1_800_000_000_000;
const base:PickupTimingSnapshot={orderId:"order-a",customerId:"customer-a",merchantShopId:"shop-a",deliveryType:"collection",verified:true,revision:0,minimumRevision:0,status:"pending",sentAt:t};
const run=(s:PickupTimingSnapshot,now:number,receipts:TimingReceipt[]=[])=>evaluatePickupTiming(s,now,receipts);
const names=(s:PickupTimingSnapshot,now:number,receipts:TimingReceipt[]=[])=>run(s,now,receipts).map(x=>x.kind);
const receipt=(s:PickupTimingSnapshot,kind:string,id:string):TimingReceipt=>({orderId:s.orderId,customerId:s.customerId,merchantShopId:s.merchantShopId,kind,id});
const pendingDone=[receipt(base,"order_sent_merchant","sent"),receipt(base,"order_sent_customer","sent")];
const accepted:PickupTimingSnapshot={...base,status:"preparing",revision:1,minimumRevision:1,acceptedAt:t+M,etaAt:t+11*M};
const ready:PickupTimingSnapshot={...accepted,status:"ready_for_pickup",revision:2,minimumRevision:2,readyAt:t+11*M};
const collected:PickupTimingSnapshot={...ready,status:"collected",revision:4,minimumRevision:4,collectedAt:t+20*M};
test("1 sent merchant alert and customer confirmation once, no early reminder",()=>{
 assert.deepEqual(names(base,t),["order_sent_merchant","order_sent_customer"]);
 assert.deepEqual(names(base,t+2*M-1,pendingDone),[]);
});
test("2 two-minute acceptance reminder once, even if current sound viewed",()=>{
 const s={...base,merchantViewedAt:t+M};
 assert.deepEqual(names(s,t+2*M,pendingDone),["unaccepted_reminder"]);
 assert.deepEqual(names(s,t+4*M,[...pendingDone,receipt(s,"unaccepted_reminder","sent")]),[]);
});
test("3 five-minute pending expiry is a revision-guarded candidate, never alert or local mutation",()=>{
 const [intent]=run(base,t+5*M,pendingDone);
 assert.equal(intent.kind,"expire_pending");assert.equal(intent.expectedRevision,0);
 assert.deepEqual(names(base,t+9*M,[...pendingDone,receipt(base,"expire_pending","sent")]),[]);
 assert.equal(names(accepted,t+5*M).includes("expire_pending"),false);
 assert.deepEqual(names({...base,minimumRevision:1},t+5*M),[]);
});
test("4 acceptance confirms authoritative ETA only if known",()=>{
 assert.deepEqual(names(accepted,t+M),["accepted_customer"]);
 assert.equal(run(accepted,t+M)[0].etaAt,t+11*M);
 assert.equal(run({...accepted,etaAt:undefined},t+M)[0].etaAt,undefined);
});
test("5 meaningful ETA episode alerts once; repeated evaluation, correction, and future events silent",()=>{
 const s={...accepted,etaAt:t+16*M,etaDelay:{id:"delay-3",observedAt:t+5*M,previousEtaAt:t+11*M,newEtaAt:t+16*M,material:true}};
 assert.deepEqual(names(s,t+5*M, [receipt(s,"accepted_customer","accepted")]),["eta_delayed"]);
 assert.deepEqual(names(s,t+6*M,[receipt(s,"accepted_customer","accepted"),receipt(s,"eta_delayed","delay-3")]),[]);
 assert.deepEqual(names({...s,etaDelay:{...s.etaDelay,material:false}},t+6*M,[receipt(s,"accepted_customer","accepted")]),[]);
 assert.deepEqual(names(s,t+4*M,[receipt(s,"accepted_customer","accepted")]),[]);
});
test("6 Ready immediate, no premature reminder; 7 one reminder at ten minutes, acknowledge suppresses, explicit delay postpones",()=>{
 const done=[receipt(ready,"ready_customer","ready")];
 assert.deepEqual(names(ready,t+11*M),["ready_customer"]);
 assert.deepEqual(names(ready,t+21*M-1,done),[]);
 assert.deepEqual(names(ready,t+21*M,done),["collection_reminder"]);
 assert.deepEqual(names(ready,t+25*M,[...done,receipt(ready,"collection_reminder","ready")]),[]);
 assert.deepEqual(names({...ready,readyAcknowledgedAt:t+12*M},t+21*M),[]);
 const delay={id:"later-1",requestedAt:t+15*M,dueAt:t+25*M};
 assert.deepEqual(names({...ready,collectionDelay:delay},t+24*M,done),[]);
 assert.deepEqual(names({...ready,collectionDelay:delay},t+25*M,done),["collection_reminder"]);
});
test("8 customer arrival explicit, scoped, one event; no automatic arrival",()=>{
 const done=[receipt(ready,"ready_customer","ready")];
 assert.deepEqual(names(ready,t+13*M,done),[]);
 const s={...ready,arrival:{id:"arrived-1",at:t+13*M,actorCustomerId:base.customerId}};
 assert.deepEqual(names(s,t+13*M,done),["customer_arrived"]);
 assert.deepEqual(names(s,t+14*M,[...done,receipt(s,"customer_arrived","arrived-1")]),[]);
 assert.deepEqual(names({...s,arrival:{...s.arrival,actorCustomerId:"other"}},t+13*M,done),[]);
});
test("9 collection only from verified terminal status; 10 rating at fifteen minutes, skip/later/submit",()=>{
 const done=[receipt(collected,"collected_customer","collected")];
 assert.deepEqual(names(collected,t+20*M),["collected_customer"]);
 assert.deepEqual(names(collected,t+35*M-1,done),[]);
 assert.deepEqual(names(collected,t+35*M,done),["rating_prompt"]);
 assert.deepEqual(names({...collected,rating:{status:"skipped"}},t+35*M,done),[]);
 assert.deepEqual(names({...collected,rating:{status:"submitted"}},t+35*M,done),[]);
 const later={...collected,rating:{status:"later" as const,id:"later-1",availableAt:t+95*M}};
 assert.deepEqual(names(later,t+95*M-1,done),[]);
 assert.deepEqual(names(later,t+95*M,done),["rating_prompt"]);
 assert.deepEqual(names({...ready,collectedAt:t+20*M},t+35*M,[]).filter(x=>x==="collected_customer"||x==="rating_prompt"),[]);
});
test("scoped receipt, deterministic id, stale/unverified/wrong delivery/cancelled and future clock guards",()=>{
 const foreign=receipt({...base,customerId:"other"},"order_sent_customer","sent");
 assert.equal(names(base,t,[foreign]).length,2);
 assert.deepEqual(run(base,t),run(base,t));
 assert.deepEqual(names({...base,verified:false},t+M),[]);
 assert.deepEqual(names({...base,deliveryType:"delivery"},t+M),[]);
 assert.deepEqual(names({...base,status:"cancelled"},t+M),[]);
 assert.deepEqual(names(base,t-1),[]);
 assert.deepEqual(names({...ready,readyAt:NaN},t+21*M),[]);
});
test("rehearsal rechecks exact state/revision and intent before recording atomically, rejects accept/expire race",()=>{
 const ledger:TimingReceipt[]=[];
 const [expire]=run(base,t+5*M,pendingDone);
 const current={...accepted,acceptedAt:t+5*M-1};
 // This is deliberately a disposable in-memory contract model, NOT a real
 // transaction or expiry handler. A future database executor must use the same guards.
 const claim=(intent:ReturnType<typeof run>[number],snapshot:PickupTimingSnapshot,now:number)=>{
   if(intent.expectedRevision!==snapshot.revision||intent.expectedStatus!==snapshot.status)return false;
   if(!run(snapshot,now,ledger).some(candidate=>candidate.key===intent.key))return false;
   ledger.push(intent);return true;
 };
 assert.equal(claim(expire,current,t+5*M),false);
 assert.equal(claim(expire,base,t+5*M),true);
 assert.equal(claim(expire,base,t+5*M),false);
 const [newIntent]=run(ready,t+11*M);
 assert.equal(claim(newIntent,ready,t+11*M),true);
 const paid={...ready,revision:3,minimumRevision:3};
 assert.equal(run(paid,t+12*M,ledger).some(i=>i.kind==="ready_customer"),false);
 assert.equal(claim(newIntent,paid,t+12*M),false);
 const [arrival]=run({...ready,arrival:{id:"explicit",at:t+13*M,actorCustomerId:base.customerId}},t+13*M,ledger);
 assert.equal(claim(arrival,collected,t+20*M),false);
});
test("ack suppresses delayed prompt unless a newer explicit Later action has been requested",()=>{
 const ack=t+12*M;
 const prior={...ready,readyAcknowledgedAt:ack,collectionDelay:{id:"old",requestedAt:t+11*M,dueAt:t+21*M}};
 assert.deepEqual(names(prior,t+21*M),[]);
 const request={...prior,collectionDelay:{id:"new",requestedAt:t+15*M,dueAt:t+25*M}};
 assert.deepEqual(names(request,t+25*M),["collection_reminder"]);
 assert.deepEqual(names(request,t+25*M,[receipt(request,"collection_reminder","new")]),[]);
});
