/** Actual Customer + Merchant clients and compiled Express API over loopback.
 * Fictional in-memory provider/RPC boundary only; NOT a PostgreSQL proof.
 * No hosted credentials, real user/merchant, provider calls or live writes.
 */
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import express from "express";
import {createPickupApi as merchantClient} from "../../../src/pickup/client.ts";
import {authAdmin} from "../../dist/lib/firebaseAdmin.js";
import {supabaseAdmin} from "../../dist/lib/supabaseAdmin.js";
import {customerOrderRoutes,merchantOrderRoutes} from "../../dist/routes/orders.js";
import {makePickupCreateRecoveryRouter} from "../../dist/routes/pickupCreateRecovery.js";
import {authenticateFirebase} from "../../dist/middleware/authenticateFirebase.js";
import {configureApiCacheSafety} from "../../dist/middleware/apiCacheSafety.js";
import {pickupWriteGate} from "../../dist/middleware/pickupWriteGate.js";
import {legacyOrderGuard} from "../../dist/legacyOrderGuard.js";
import {MERCHANT_UNFINISHED_FILTER} from "../../dist/orders/merchantInboxRead.js";
const checkout=process.env.L4_R1_CUSTOMER_CHECKOUT;
assert.ok(checkout && process.env.VENDOR_PILOT_FIXTURE_ONLY==="1","Explicit isolated Customer checkout required");
for(const k of ["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","FIREBASE_PROJECT_ID","FIREBASE_CLIENT_EMAIL","FIREBASE_PRIVATE_KEY","DATABASE_URL"])assert.ok(!process.env[k],"Provider configuration forbidden");
const {createPickupApi:customerClient}=await import(pathToFileURL(join(resolve(checkout),"src/pickup/client.ts")).href);
const selected="fictional-pilot-vendor",other="fictional-other-vendor",legacy="shop-my-kota-ivory-park";
const customerUid="fictional-consenting-customer",merchantUid="fictional-merchant",otherUid="fictional-other-customer";
const shops=[selected,other,legacy,"fictional-independent-vendor"].map((id,i)=>({id,owner_id:i===3?"fictional-independent-owner":merchantUid,name:"Fictional kitchen "+i,location:"Tembisa (fictional)",is_active:true,effective_is_active:true,availability_revision:0,approval_status:"approved",archived_at:null,lat:-26,lng:28,pickup_payment_methods:["cash","card_machine"]}));
const menu=shops.map(s=>({id:"meal-"+s.id,shop_id:s.id,name:"Fictional meal",price:30,is_available:true}));
const saved=[],events=[],recovery=new Map(),commands=new Map(),rpcCalls=[];
const seeded=shops.filter(s=>s.id!==selected).map(s=>({id:randomUUID(),shop_id:s.id,user_id:customerUid,status:"pending",payment_status:"unpaid",delivery_type:"collection",delivery_status:"none",revision:0,created_at:new Date().toISOString(),create_intent_hash:"a".repeat(64),total_price:30}));
saved.push(...structuredClone(seeded));
const tableRows=t=>({shops,shops_with_availability:shops,menu_items:menu,orders:saved,pickup_order_events:events,pickup_push_subscriptions:[]}[t]);
supabaseAdmin.from=table=>{
 const source=tableRows(table);assert.ok(Array.isArray(source),"Unexpected fixture table "+table);
 const predicates=[],sorts=[];let limit=1000,offset=0;
 const output=single=>{
  const rows=source.filter(r=>predicates.every(f=>f(r))).sort((a,b)=>{
   for(const [k,asc] of sorts){const v=String(a[k]??"").localeCompare(String(b[k]??""));if(v)return asc?v:-v;}return 0;
  }).slice(offset,offset+limit);
  return {data:structuredClone(single?rows[0]??null:rows),error:null};
 };
 const q={select:()=>q,eq:(k,v)=>{predicates.push(r=>r[k]===v);return q;},is:(k,v)=>{predicates.push(r=>r[k]===v);return q;},in:(k,v)=>{predicates.push(r=>v.includes(r[k]));return q;},
  or:filter=>{assert.equal(filter,MERCHANT_UNFINISHED_FILTER);predicates.push(r=>!["cancelled","collected","delivered","completed"].includes(r.status));return q;},
  order:(k,o)=>{sorts.push([k,o?.ascending!==false]);return q;},limit:n=>{limit=n;return q;},range:(a,b)=>{offset=a;limit=b-a+1;return q;},
  maybeSingle:async()=>output(true),then:(ok,bad)=>Promise.resolve(output(false)).then(ok,bad)};
 return q;
};
const fail=message=>({data:null,error:{message}}),success=data=>({data:structuredClone(data),error:null});
const state=uid=>recovery.get(uid)??{phase:"clear",revision:0,key:null,order_id:null};
supabaseAdmin.rpc=async(name,a)=>{
 rpcCalls.push({name,uid:a.p_uid,order:a.p_order_id});
 const prior=state(a.p_uid);
 if(name==="pickup_create_recovery_read")return success(prior);
 if(name==="pickup_create_recovery_reserve"){
  if(prior.phase!=="clear"||prior.revision!==a.p_revision)return fail("PICKUP_RECOVERY_CONFLICT");
  const s={phase:"reserved",revision:prior.revision+1,key:a.p_key,order_id:null};recovery.set(a.p_uid,{...s,hash:a.p_hash});return success(s);
 }
 if(name==="pickup_create_recovery_resolve"){
  if(prior.revision!==a.p_revision||prior.key!==a.p_key|| (a.p_action==="acknowledge"&&(prior.phase!=="committed"||prior.order_id!==a.p_order_id))||(a.p_action==="discard"&&(prior.phase!=="reserved"||saved.some(o=>o.idempotency_key===a.p_key))))return fail("PICKUP_RECOVERY_CONFLICT");
  const s={phase:"clear",revision:prior.revision+1,key:null,order_id:null};recovery.set(a.p_uid,s);return success(s);
 }
 if(name==="pickup_create_order_reserved"){
  if(prior.phase!=="reserved"||prior.key!==a.p_record.idempotency_key||prior.hash!==a.p_intent_hash)return fail("PICKUP_RECOVERY_REQUIRED");
  // Simulated persistence boundary. Exact server-calculated record is saved.
  const r={...a.p_record,id:randomUUID(),user_id:a.p_uid,status:"pending",payment_status:"unpaid",delivery_type:"collection",delivery_status:"none",revision:0,created_at:new Date().toISOString(),create_intent_hash:a.p_intent_hash};
  saved.push(r);events.push({id:randomUUID(),order_id:r.id,kind:"created",revision:0,occurred_at:new Date().toISOString()});
  recovery.set(a.p_uid,{phase:"committed",revision:prior.revision+1,key:prior.key,order_id:r.id});
  return success({order:r,replayed:false});
 }
 if(name==="pickup_order_command"){
  const r=saved.find(r=>r.id===a.p_order_id);if(!r)return fail("ORDER_NOT_FOUND");
  const key=r.id+":"+a.p_command_id,old=commands.get(key);
  if(old)return success({order:r,replayed:true,event:old});
  if(r.revision!==a.p_expected_revision)return fail("ORDER_STATE_CHANGED");
  let kind;
  if(a.p_action==="accept"&&r.status==="pending"){r.status="preparing";kind="accepted";}
  else if(a.p_action==="ready"&&r.status==="preparing"){r.status="ready_for_pickup";kind="ready";}
  else if(a.p_action==="confirm_payment"&&r.status==="ready_for_pickup"&&r.payment_status==="unpaid"){r.payment_status="paid";r.payment_method=a.p_payment_method;kind="payment_confirmed";}
  else if(a.p_action==="collect"&&r.status==="ready_for_pickup"&&r.payment_status==="paid"&&a.p_handover_confirmed){r.status="collected";kind="collected";}
  else return fail("INVALID_ORDER_TRANSITION");
  r.revision++;const event={id:randomUUID(),command_id:a.p_command_id,actor_uid:a.p_uid,order_id:r.id,kind,revision:r.revision,occurred_at:new Date().toISOString()};
  commands.set(key,event);events.push(event);return success({order:r,replayed:false,event});
 }
 throw Error("Unexpected fictional RPC "+name);
};
authAdmin.verifyIdToken=async token=>{
 assert.ok([customerUid,merchantUid,otherUid,"fictional-independent-owner","fictional-anonymous","fictional-legacy-customer"].includes(token),"Unknown fixture identity");
 return {uid:token,firebase:{sign_in_provider:token==="fictional-anonymous"?"anonymous":"password"}};
};
const app=express();configureApiCacheSafety(app);app.use(pickupWriteGate,legacyOrderGuard,express.json());
app.use("/api/v1/orders",customerOrderRoutes);app.use("/api/v1/merchant/orders",merchantOrderRoutes);
app.use("/api/v1/pickup-create-recovery",makePickupCreateRecoveryRouter({rpc:(n,a)=>supabaseAdmin.rpc(n,a),authenticate:authenticateFirebase}));
const server=app.listen(0,"127.0.0.1");await once(server,"listening");
const base="http://127.0.0.1:"+server.address().port;
const customer=customerClient(base,async()=>customerUid),merchant=merchantClient(base,async()=>merchantUid);
const outsider=customerClient(base,async()=>otherUid),wrongMerchant=merchantClient(base,async()=>"fictional-independent-owner");
const intent=(shop=selected)=>({contract_version:"pickup-v1",idempotency_key:randomUUID(),shop_id:shop,items:[{menu_item_id:"meal-"+shop,quantity:2}],delivery_type:"collection",delivery_schedule_mode:"standard",payment_method:"cash",customer_details:{name:"Fictional Customer",phone:"+27710000001"},launch_location:{lat:-26,lng:28}});
const command=(rev,extra={})=>({command_id:randomUUID(),expected_revision:rev,...extra});
const consent=(body,q)=>({...body,consent:{currency:"ZAR",total_minor:q.total_minor,pricing_fingerprint:q.pricing_fingerprint}});
const expectCode=code=>e=>e.code===code;
try{
 process.env.PICKUP_WRITES_ENABLED="true";process.env.PICKUP_TEST_CUSTOMER_UID="fictional-legacy-customer";
 process.env.PICKUP_VENDOR_PILOT_SHOP_ID=selected;process.env.PICKUP_VENDOR_PILOT_CUSTOMER_UID=customerUid;
 delete process.env.PICKUP_VENDOR_PILOT_ENABLED;
 assert.equal((await customer.quote(intent())).quote.can_submit,false);
 process.env.PICKUP_VENDOR_PILOT_ENABLED="true";
 const body=intent(),q=(await customer.quote(body)).quote;
 assert.equal(q.can_submit,true);assert.equal(q.total_minor,6000);assert.equal(q.service_fee_minor,0);
 assert.equal((await outsider.quote(intent())).quote.can_submit,false);
 const anonymous=customerClient(base,async()=>"fictional-anonymous");assert.equal((await anonymous.quote(intent())).quote.can_submit,false);
 for(const shop of shops.filter(s=>s.id!==selected)){
  const b=intent(shop.id),denied=(await customer.quote(b)).quote;assert.equal(denied.can_submit,false);
  const req=consent(b,denied),before=rpcCalls.length;
  await assert.rejects(customer.reserveRecovery({revision:0,request:req}),expectCode("PICKUP_TEST_NOT_ALLOWED"));
  await assert.rejects(customer.create(req),expectCode("PICKUP_TEST_NOT_ALLOWED"));
  assert.equal(rpcCalls.length,before);
 }
 const outside=intent();outside.launch_location={lat:-27,lng:28};
 await assert.rejects(customer.quote(outside),expectCode("OUTSIDE_PICKUP_RADIUS"));
 const shop=shops[0];shop.is_active=shop.effective_is_active=false;
 await assert.rejects(customer.quote(intent()),expectCode("SHOP_UNAVAILABLE"));shop.is_active=shop.effective_is_active=true;
 shop.pickup_payment_methods=["card_machine"];assert.equal((await customer.quote(intent())).quote.can_submit,false);shop.pickup_payment_methods=["cash","card_machine"];
 const valid=consent(body,q);
 await assert.rejects(outsider.create(valid),expectCode("PICKUP_TEST_NOT_ALLOWED"));
 const reservation=await customer.reserveRecovery({revision:0,request:valid});assert.equal(reservation.phase,"reserved");
 const lost=customerClient(base,async()=>customerUid,async(...args)=>{const response=await fetch(...args);assert.equal(response.status,201);throw Error("Fictional lost response");});
 await assert.rejects(lost.create(valid),expectCode("CONNECTION_LOST"));
 assert.equal((await customer.recovery()).phase,"committed");
 const result=await customer.create(valid),id=result.order.id;
 assert.equal(result.replayed,true);assert.equal(saved.filter(o=>o.shop_id===selected).length,1);
 const recoveryState=await customer.recovery();assert.equal((await customer.resolveRecovery({revision:recoveryState.revision,key:recoveryState.key,action:"acknowledge",order_id:id})).phase,"clear");
 assert.equal((await merchant.orders(true)).orders.find(o=>o.id===id).total_price,60);
 assert.equal((await wrongMerchant.orders(true)).orders.some(o=>o.id===id),false);
 await assert.rejects(wrongMerchant.command(id,"accept",command(0)),expectCode("FORBIDDEN"));
 await assert.rejects(outsider.order(id),expectCode("ORDER_NOT_FOUND"));
 // Even the correct owner of other shops cannot operate their deliberately seeded orders.
 for(const o of seeded){
  const owner=shops.find(s=>s.id===o.shop_id).owner_id;
  const m=merchantClient(base,async()=>owner);const before=rpcCalls.length;
  for(const action of ["accept","ready","reject","payment-confirmation","collect"]){
   await assert.rejects(m.command(o.id,action,command(0,{reason:"Fictional",payment_method:"cash",handover_confirmed:true})),expectCode("PICKUP_TEST_NOT_ALLOWED"));
  }
  await assert.rejects(customer.command(o.id,"cancel",command(0,{reason:"Fictional"}),false),expectCode("PICKUP_TEST_NOT_ALLOWED"));
  assert.equal(rpcCalls.length,before);
 }
 const accepted=await merchant.command(id,"accept",command(0));assert.equal(accepted.order.status,"preparing");
 const ready=command(1);assert.equal((await merchant.command(id,"ready",ready)).order.status,"ready_for_pickup");
 assert.equal((await merchant.command(id,"ready",ready)).replayed,true);
 await assert.rejects(merchant.command(id,"collect",command(2,{handover_confirmed:true})),expectCode("INVALID_ORDER_TRANSITION"));
 await assert.rejects(merchant.command(id,"payment-confirmation",command(2,{payment_method:"online"})),expectCode("INVALID_PAYMENT_METHOD"));
 assert.equal((await merchant.command(id,"payment-confirmation",command(2,{payment_method:"cash"}))).order.payment_status,"paid");
 assert.equal((await customer.order(id)).order.status,"ready_for_pickup");
 await assert.rejects(merchant.command(id,"collect",command(3)),expectCode("HANDOVER_CONFIRMATION_REQUIRED"));
 assert.equal((await merchant.command(id,"collect",command(3,{handover_confirmed:true}))).order.status,"collected");
 const receipt=await customer.order(id);assert.equal(receipt.order.payment_status,"paid");assert.equal(receipt.order.status,"collected");assert.equal(receipt.events.length,5);assert.equal(receipt.order.total_price,60);
 // A changed price still requires explicit fresh consent. No automatic retry.
 const card={...intent(),payment_method:"card_machine"},oldQuote=(await customer.quote(card)).quote,stale=consent(card,oldQuote);
 const clear=await customer.recovery();await customer.reserveRecovery({revision:clear.revision,request:stale});
 menu[0].price=35;const count=saved.length;
 await assert.rejects(customer.create(stale),expectCode("PRICE_CHANGED"));assert.equal(saved.length,count);
 const pending=await customer.recovery();assert.equal(pending.phase,"reserved");
 await customer.resolveRecovery({revision:pending.revision,key:pending.key,action:"discard",order_id:null});
 const newCard={...card,idempotency_key:randomUUID()},newQuote=(await customer.quote(newCard)).quote;assert.equal(newQuote.total_minor,7000);
 const fresh=consent(newCard,newQuote),freshState=await customer.recovery();await customer.reserveRecovery({revision:freshState.revision,request:fresh});
 const cardOrder=(await customer.create(fresh)).order;
 await merchant.command(cardOrder.id,"accept",command(0));await merchant.command(cardOrder.id,"ready",command(1));
 await merchant.command(cardOrder.id,"payment-confirmation",command(2,{payment_method:"card_machine"}));
 await merchant.command(cardOrder.id,"collect",command(3,{handover_confirmed:true}));
 const cardReceipt=await customer.order(cardOrder.id);assert.equal(cardReceipt.order.payment_method,"card_machine");assert.equal(cardReceipt.order.total_price,70);assert.equal(cardReceipt.order.status,"collected");
 assert.deepEqual(saved.filter(o=>o.shop_id!==selected),seeded);
 process.env.PICKUP_WRITES_ENABLED="false";
 assert.equal((await customer.quote(intent())).quote.can_submit,false);
 await assert.rejects(customer.create(valid),expectCode("PICKUP_WRITES_DISABLED"));
 await assert.rejects(merchant.command(id,"collect",command(4,{handover_confirmed:true})),expectCode("PICKUP_WRITES_DISABLED"));
 assert.equal((await customer.order(id)).order.status,"collected");
 console.log("PASS: current actual Customer/Merchant clients + actual compiled Express routes; fictional shop-scoped quote, reserve, lost response, exact replay, create, merchant receipt, accept, ready, cash/card, changed price, separate collection and history.");
 console.log("PASS: wrong customer, anonymous, wrong merchant, other open/approved shops (including legacy and same owner), invalid price method, distance, unavailable shop, pause; no other-shop mutations.");
 console.log("LIMIT: database/RPC and Firebase identity are fictional in-memory boundaries; no PostgreSQL durability/concurrency, real push, or live operations certified.");
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
