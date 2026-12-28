// Loopback-only integration of the two checked client adapters, real API routes,
// and a freshly created synthetic PostgreSQL database. Never a hosted rehearsal.
import assert from "node:assert/strict";
import {fileURLToPath,pathToFileURL} from "node:url";
import {readFileSync,appendFileSync} from "node:fs";
import path from "node:path";
import os from "node:os";
import {once} from "node:events";
if(process.env.PICKUP_TEST_ISOLATED!=="1" || Object.keys(process.env).some(k=>/^(DATABASE_URL|SUPABASE_|FIREBASE_|PGHOST|PGDATABASE|VERCEL_ENV)/.test(k)))throw Error("Only disposable local rehearsal allowed.");
const modulePath=process.env.EMBEDDED_PG_MODULE,customerPath=process.env.CUSTOMER_PICKUP_CLIENT;
if(!modulePath||!path.isAbsolute(modulePath)||!customerPath||!path.isAbsolute(customerPath))throw Error("Explicit local fixture modules required.");
const vendorNight=process.env.PICKUP_FIXTURE_NIGHT==="1";
const pilotShop=vendorNight?"demo-vendor-africa":"shop-my-kota-ivory-park";
const root=fileURLToPath(new URL("../../../",import.meta.url));
const port=56000+(process.pid%700),dir=path.join(os.tmpdir(),"le-checkout-contract-"+process.pid);
const {default:EmbeddedPostgres}=await import(pathToFileURL(modulePath).href);
const pg=new EmbeddedPostgres({databaseDir:dir,user:"postgres",password:"fixture-only",port,persistent:false,onLog:()=>{},onError:()=>{}});
const originalFetch=globalThis.fetch;
globalThis.fetch=(url,opts)=>{const u=new URL(typeof url==="string"?url:url.url??url.href);if(u.protocol!=="http:"||u.hostname!=="127.0.0.1")throw Error("Fixture refuses outbound HTTP");return originalFetch(url,opts);};
const hold=setInterval(()=>{},1000);
let setup,db,server;
try{
 await pg.initialise();
 appendFileSync(dir+"/postgresql.conf","\nunix_socket_directories = ''\nlisten_addresses = '127.0.0.1'\n");
 await pg.start();
 setup=pg.getPgClient();await setup.connect();
 for(const p of ["localeats-api/tests/pickup/schema.sql","supabase/drafts/pickup_launch_foundation.sql","supabase/drafts/pickup_zero_fee.sql","supabase/drafts/merchant_availability.sql","supabase/drafts/pickup_create_recovery.sql","supabase/drafts/20261225210000_customer_active_pickup_index.sql"]){
  await setup.query(readFileSync(root+"/"+p,"utf8"));console.log("Applied only to disposable fixture: "+p);
 }
 // Synthetic base schema omits this optional existing storefront field.
 await setup.query("alter table public.shops add column logo_url text");
 // Existing contract requires the configured test shop ID; all contents here are fictional.
 await setup.query("insert into public.shops(id,owner_id,name,location,is_active,approval_status,lat,lng) values($1,$2,$3,$4,true,'approved',-26,28)",[pilotShop,"fixture-merchant","Synthetic kitchen","Tembisa synthetic fixture"]);
 await setup.query("update public.shops set pickup_payment_methods=ARRAY['cash','card_machine'] where id=$1",[pilotShop]);
 await setup.query("insert into public.menu_items values($1,$2,$3,30,true)",["fixture-meal",pilotShop,"Fixture meal"]);
 const {authAdmin}=await import("../../dist/lib/firebaseAdmin.js");
 const {supabaseAdmin}=await import("../../dist/lib/supabaseAdmin.js");
 const {createApiApp}=await import("../../dist/server.js");
 const {createPickupApi:customerClient}=await import(pathToFileURL(customerPath).href);
 const {createPickupApi:merchantClient}=await import("../../../src/pickup/client.ts");
 // Fixture provider only. No external tokens or auth service calls.
 authAdmin.verifyIdToken=async token=>{
  if(!["fixture-customer","fixture-merchant","fixture-other"].includes(token))throw Error("Unknown fixture identity");
  return {uid:token};
 };
 db=pg.getPgClient();await db.connect();await db.query("set role service_role");
 const allowed=new Set(["orders","shops_with_availability","shops","menu_items","pickup_order_events","pickup_push_subscriptions"]);
 const ident=s=>{if(!/^[a-z_]+$/.test(s))throw Error("Invalid fixture identifier");return '"'+s+'"';};
 let offline=false;
 // A small read-only PostgREST adapter over actual PostgreSQL; exact count and
 // returned rows are from the same statement, never from separate snapshots.
 supabaseAdmin.from=table=>{
  if(!allowed.has(table))throw Error("Unexpected fixture table");
  const predicates=[],params=[],sort=[];let max=250,offset=0,single=false,exact=false,fields="*";
  const val=x=>{params.push(x);return "$"+params.length;};
  const q={
    select:(columns,options)=>{fields=columns==="*"?"*":columns.split(",").map(ident).join(",");exact=options?.count==="exact";return q;},
    eq:(k,v)=>{predicates.push(ident(k)+"="+val(v));return q;},
    is:(k,v)=>{if(v!==null)throw Error("Fixture only supports null predicate");predicates.push(ident(k)+" is null");return q;},
    in:(k,v)=>{if(!Array.isArray(v)||!v.length)throw Error("Fixture requires non-empty set");predicates.push(ident(k)+" in ("+v.map(val).join(",")+")");return q;},
    or:filter=>{
      const codes={
       "status.is.null,status.not.in.(cancelled,collected,delivered,completed)":["cancelled","collected","delivered","completed"],
       "status.is.null,status.not.in.(collected,cancelled,completed,rejected,declined,delivered)":["collected","cancelled","completed","rejected","declined","delivered"]
      }[filter];
      if(!codes)throw Error("Unexpected fixture filter");
      predicates.push('(status is null or status not in ('+codes.map(val).join(",")+'))');return q;
    },
    order:(k,o)=>{sort.push(ident(k)+(o?.ascending===false?" desc":" asc"));return q;},
    limit:n=>{assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=250);max=n;return q;},
    range:(a,b)=>{assert.ok(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&b>=a&&b-a<250);offset=a;max=b-a+1;return q;},
    maybeSingle:()=>{single=true;return load();},
    then:(yes,no)=>load().then(yes,no)
  };
  async function load(){
   if(offline)return {data:null,error:{message:"Synthetic connection interrupted"},count:null};
   try{
    const filtered="select * from public."+ident(table)+(predicates.length?" where "+predicates.join(" and "):"");
    const page="select "+fields+" from filtered"+(sort.length?" order by "+sort.join(","):"")+" limit "+val(max)+" offset "+val(offset);
    const result=(await db.query("with filtered as ("+filtered+") select jsonb_build_object('rows',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from ("+page+")p),'count',"+(exact?"(select count(*) from filtered)":"null")+") value",params)).rows[0].value;
    if(single&&result.rows.length>1)throw Error("Fixture row count not singular");
    return {data:single?result.rows[0]??null:result.rows,error:null,count:result.count};
   }catch(e){console.warn("Fixture read error",table,typeof e?.code==="string"?e.code:"internal",String(e?.message||""));return {data:null,error:{message:"Synthetic database read failed"},count:null};}
  }
  return q;
 };
 const signatures={
   pickup_create_recovery_read:[["p_uid","text"]],
   pickup_create_recovery_reserve:[["p_uid","text"],["p_revision","integer"],["p_key","uuid"],["p_hash","text"]],
   pickup_create_recovery_resolve:[["p_uid","text"],["p_revision","integer"],["p_key","uuid"],["p_action","text"],["p_order_id","uuid"]],
   pickup_create_order_reserved:[["p_uid","text"],["p_intent_hash","text"],["p_record","jsonb"]],
   pickup_order_command:[["p_uid","text"],["p_order_id","uuid"],["p_action","text"],["p_command_id","uuid"],["p_expected_revision","integer"],["p_reason","text"],["p_payment_method","text"],["p_handover_confirmed","boolean"]]
 };
 supabaseAdmin.rpc=async(name,args)=>{
  if(offline)return {data:null,error:{message:"Synthetic connection interrupted"}};
  const sig=signatures[name];if(!sig)throw Error("Unexpected fixture RPC");
  const client=pg.getPgClient();
  try{
   await client.connect();await client.query("set role service_role");
   const values=sig.map(([k,t])=>t==="jsonb"?JSON.stringify(args[k]):args[k]??null);
   const result=await client.query("select public."+ident(name)+"("+sig.map(([,t],i)=>"$"+(i+1)+"::"+t).join(",")+") result",values);
   return {data:result.rows[0].result,error:null};
  }catch(e){console.warn("Fixture RPC result",name,String(e?.code||""),String(e?.message||""));return {data:null,error:{message:typeof e.message==="string"?e.message:"Synthetic RPC failed"}};}
  finally{await client.end();}
 };
 // Mutation flag exists only in this fresh process with no remote DB settings.
 process.env.PICKUP_WRITES_ENABLED="false";
 if(vendorNight){
  process.env.PICKUP_VENDOR_PILOT_ENABLED="true";
  process.env.PICKUP_VENDOR_PILOT_SHOP_ID=pilotShop;
  process.env.PICKUP_VENDOR_PILOT_CUSTOMER_UID="fixture-customer";
 }else process.env.PICKUP_TEST_CUSTOMER_UID="fixture-customer";
 const app=createApiApp();server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const base="http://127.0.0.1:"+server.address().port;
 const customer=customerClient(base,async()=>"fixture-customer"),merchant=merchantClient(base,async()=>"fixture-merchant"),other=customerClient(base,async()=>"fixture-other");
 const intent={contract_version:"pickup-v1",idempotency_key:crypto.randomUUID(),shop_id:pilotShop,items:[{menu_item_id:"fixture-meal",quantity:2}],delivery_type:"collection",delivery_schedule_mode:"standard",payment_method:"cash",customer_details:{name:"Fixture person",phone:"+27712345678"},launch_location:{lat:-26,lng:28}};
 const denied=await customer.quote(intent);assert.equal(denied.quote.can_submit,false);
 const accepted={...intent,consent:{currency:"ZAR",total_minor:denied.quote.total_minor,pricing_fingerprint:denied.quote.pricing_fingerprint}};
 await assert.rejects(()=>customer.reserveRecovery({revision:0,request:accepted}),e=>e.status===503);
 process.env.PICKUP_WRITES_ENABLED="true"; // loopback fixture only
 let closeAfterHours;
 if(vendorNight){
  const idS=intent.shop_id;
  const sched=(await setup.query("select shop_schedule_open('08:00','17:00', '2026-12-27 22:30:00+02') night, shop_schedule_open('08:00','17:00', '2026-12-28 12:00:00+02') as daytime, shop_schedule_open('21:00','03:00', '2026-12-28 01:00:00+02') overnight")).rows[0];
  assert.deepEqual(sched,{night:false,daytime:true,overnight:true});
  // The clock is isolated via explicit SAST instants. Constrain the synthetic shop schedule outside the current hour.
  const prior=(await setup.query("update shops set opening_time=to_char((now() at time zone 'Africa/Johannesburg')+interval '3 hours','HH24:MI'), closing_time=to_char((now() at time zone 'Africa/Johannesburg')+interval '4 hours','HH24:MI') where id=$1 returning availability_revision",[idS])).rows[0];
  const toggle=async(who,open,confirmed,revision)=>(await setup.query('select public.merchant_set_availability($1,$2,$3,$4,$5) AS r',[who,idS,open,confirmed,revision])).rows[0].r;
  await assert.rejects(()=>customer.quote(intent),e=>e.code==='SHOP_UNAVAILABLE');
  await assert.rejects(()=>toggle('fixture-other',true,true,prior.availability_revision),/FORBIDDEN/);
  await assert.rejects(()=>toggle('fixture-merchant',true,false,prior.availability_revision),/OUTSIDE_HOURS_CONFIRMATION_REQUIRED/);
  const ov=await toggle('fixture-merchant',true,true,prior.availability_revision);
  assert.equal(ov.effective_is_active,true);
  assert.equal((await setup.query("select shop_effective_open(s,availability_override_until+interval '2 seconds') is_open from shops s where id=$1",[idS])).rows[0].is_open,false);
  await assert.rejects(()=>customer.quote({...intent,launch_location:{lat:-26.05,lng:28}}), e=>e.code==="OUTSIDE_PICKUP_RADIUS");
  assert.equal((await customer.quote({...intent,launch_location:{lat:-26.03,lng:28}})).quote.can_submit,true);
  assert.equal((await other.quote(intent)).quote.can_submit,false);
  const otherOrder={...intent,shop_id:"shop",items:[{menu_item_id:"item",quantity:1}]};
  const oquote=(await customer.quote(otherOrder)).quote;
  assert.equal(oquote.can_submit,false);
  const offShop={...otherOrder,consent:{currency:"ZAR",total_minor:oquote.total_minor,pricing_fingerprint:oquote.pricing_fingerprint}};
  await assert.rejects(()=>customer.reserveRecovery({revision:0,request:offShop}),e=>e.code==="PICKUP_TEST_NOT_ALLOWED");
  await assert.rejects(()=>customer.create(offShop),e=>e.code==="PICKUP_TEST_NOT_ALLOWED");
  console.log("PASS: SAST daytime, night and overnight, closed quote denied, wrong owner and unconfirmed after-hours rejected, 1h override expiry, ~3.34 km vs ~5.56 km, unselected shop quote/reservation/creation denied, other customer denied");
  closeAfterHours=async()=>{
   const closed=await toggle('fixture-merchant',false,false,ov.availability_revision);
   assert.equal(closed.effective_is_active,false);assert.equal(closed.availability_override_until,null);
   await assert.rejects(()=>customer.quote(intent),e=>e.code==='SHOP_UNAVAILABLE');
   assert.equal((await setup.query("select count(*)::int n from orders where shop_id <> $1 and user_id='fixture-customer'",[idS])).rows[0].n,0);
  };
 }
 const q=(await customer.quote(intent)).quote;assert.equal(q.can_submit,true);assert.equal(q.total_minor,6000);assert.equal(q.service_fee_minor,0);
 const initial=await customer.recovery();assert.equal(initial.phase,"clear");
 const reserved=await customer.reserveRecovery({revision:initial.revision,request:accepted});assert.equal(reserved.phase,"reserved");
 assert.equal((await other.recovery()).phase,"clear");
 let responseStatus,responseCode;const lost=customerClient(base,async()=>"fixture-customer",async(...args)=>{const response=await fetch(...args);responseStatus=response.status;const result=await response.json();responseCode=result.code;throw Error("Synthetic response lost after commit");});
 await assert.rejects(()=>lost.create(accepted),e=>e.code==="CONNECTION_LOST");assert.equal(responseStatus,201,"Underlying fixture create response: "+responseCode);
 const fresh=customerClient(base,async()=>"fixture-customer");const recovered=await fresh.recovery();assert.equal(recovered.phase,"committed");assert.equal(recovered.key,accepted.idempotency_key);
 const id=recovered.order_id;
 const retry=await Promise.all([customer.create(accepted),fresh.create(accepted)]);
 assert.ok(retry.every(r=>r.order.id===id&&r.replayed===true));
 assert.equal((await setup.query("select count(*)::int as n from public.orders where idempotency_key=$1",[accepted.idempotency_key])).rows[0].n,1);
 assert.equal((await setup.query("select count(*)::int as n from public.pickup_order_events where order_id=$1",[id])).rows[0].n,1);
 const active=(await fresh.activePickups()).orders;assert.equal(active.length,1);assert.equal(active[0].id,id);assert.equal(active[0].total_price,60);
 assert.equal((await other.activePickups()).orders.length,0);
 const incoming=(await merchant.orders(true)).orders.find(o=>o.id===id);assert.ok(incoming);assert.equal(incoming.total_price,60);assert.equal(incoming.status,"pending");
 assert.equal((await fresh.resolveRecovery({revision:recovered.revision,key:recovered.key,action:"acknowledge",order_id:id})).phase,"clear");
 console.log("PASS: disabled gate, authoritative R60 quote, lost response, fresh-device recovery, two exact retries, one persisted order/one initial event, same price on Customer/Merchant.");
 const command=(revision,extra={})=>({command_id:crypto.randomUUID(),expected_revision:revision,...extra});
 const accept=command(0);const a=await merchant.command(id,"accept",accept);assert.equal(a.order.status,"preparing");assert.equal(a.command_receipt.order_id,id);
 assert.equal((await fresh.order(id)).order.status,"preparing");
 const ready=command(1);assert.equal((await merchant.command(id,"ready",ready)).order.status,"ready_for_pickup");
 const replay=await merchant.command(id,"ready",ready);assert.equal(replay.replayed,true);
 assert.equal((await fresh.activePickups()).orders[0].status,"ready_for_pickup");
 assert.equal((await fresh.order(id)).order.payment_status,"unpaid");
 await assert.rejects(()=>merchant.command(id,"collect",command(2,{handover_confirmed:true})));
 await merchant.command(id,"payment-confirmation",command(2,{payment_method:"cash"}));
 assert.equal((await fresh.order(id)).order.payment_status,"paid");
 await merchant.command(id,"collect",command(3,{handover_confirmed:true}));
 const final=(await fresh.order(id));assert.equal(final.order.status,"collected");assert.equal(final.order.total_price,60);
 assert.equal((await fresh.activePickups()).orders.length,0);
 assert.equal((await merchant.orders(true)).orders.find(o=>o.id===id).status,"collected");assert.equal(final.events.length,5);
 assert.equal((await setup.query("select count(*)::int as n from public.orders where idempotency_key=$1",[accepted.idempotency_key])).rows[0].n,1);
 offline=true;await assert.rejects(()=>fresh.activePickups());await assert.rejects(()=>merchant.orders(true));offline=false;assert.equal((await fresh.order(id)).order.status,"collected");
 console.log("PASS: Preparing, Ready, unpaid/paid separate, handover/Collected, retry receipt, exact event count, failure/reconnect recovery.");
 // Intentional second independent fixture order, with a changed quote and physical-card payment.
 const cardIntent={...intent,idempotency_key:crypto.randomUUID(),payment_method:"card_machine"};
 const oldQuote=(await fresh.quote(cardIntent)).quote;
 const oldCard={...cardIntent,consent:{currency:"ZAR",total_minor:oldQuote.total_minor,pricing_fingerprint:oldQuote.pricing_fingerprint}};
 const oldReservation=await fresh.reserveRecovery({revision:(await fresh.recovery()).revision,request:oldCard});
 await setup.query("update public.menu_items set price=35 where id=$1",["fixture-meal"]);
 await assert.rejects(()=>fresh.create(oldCard),e=>e.code==="PRICE_CHANGED"&&e.status===409);
 assert.equal((await setup.query("select count(*)::int n from public.orders where idempotency_key=$1",[cardIntent.idempotency_key])).rows[0].n,0);
 await fresh.resolveRecovery({revision:oldReservation.revision,key:oldReservation.key,action:"discard",order_id:null});
 const newIntent={...cardIntent,idempotency_key:crypto.randomUUID()};const newQuote=(await fresh.quote(newIntent)).quote;assert.equal(newQuote.total_minor,7000);
 const newCard={...newIntent,consent:{currency:"ZAR",total_minor:newQuote.total_minor,pricing_fingerprint:newQuote.pricing_fingerprint}};
 await fresh.reserveRecovery({revision:(await fresh.recovery()).revision,request:newCard});
 const card=await fresh.create(newCard);const cardId=card.order.id;const cardRecovery=await fresh.recovery();
 await fresh.resolveRecovery({revision:cardRecovery.revision,key:cardRecovery.key,action:"acknowledge",order_id:cardId});
 await merchant.command(cardId,"accept",command(0));await merchant.command(cardId,"ready",command(1));
 await merchant.command(cardId,"payment-confirmation",command(2,{payment_method:"card_machine"}));
 await merchant.command(cardId,"collect",command(3,{handover_confirmed:true}));
 const cardFinal=await fresh.order(cardId);assert.equal(cardFinal.order.status,"collected");assert.equal(cardFinal.order.payment_method,"card_machine");assert.equal(cardFinal.order.total_price,70);
 assert.equal((await setup.query("select count(*)::int n from public.orders where idempotency_key=$1",[newIntent.idempotency_key])).rows[0].n,1);
 assert.equal((await setup.query("select count(*)::int n from public.orders where create_intent_hash is not null and (delivery_type<>'collection' or rider_id is not null or delivery_status<>'none')")).rows[0].n,0);
 if(process.env.PICKUP_BROWSER_TEST==="1"){
  const {runPickupBrowser}=await import("./browser-checkout.mjs");
  await runPickupBrowser({base,root,customerPath,pilotShop,setup});
 }
 if(closeAfterHours)await closeAfterHours();
 process.env.PICKUP_WRITES_ENABLED="false";
 assert.equal((await fresh.order(cardId)).order.status,'collected');
 if(vendorNight)console.log("PASS: shop closed, override cleared, no test purchases at other shops, writes off and receipt still readable");
 console.log("PASS: changed price rejected with no new order; explicit discard and fresh R70 consent; second intentional order collected after physical-card confirmation. Local mutation flag turned off.");
 console.log("PASS: both actual client adapters + actual API routes + PostgreSQL, no real account/provider/hosted order.");
}catch(e){console.error(e instanceof Error?e.message:"Rehearsal failed");process.exitCode=1;}
finally{delete process.env.PICKUP_WRITES_ENABLED;if(server){await new Promise(r=>server.close(r));}await db?.end();await setup?.end();await pg.stop();clearInterval(hold);globalThis.fetch=originalFetch;}
