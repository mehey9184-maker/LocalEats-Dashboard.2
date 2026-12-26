// Offline integration: real Express routes + actual PostgreSQL transactions + both shipped client adapters.
// Identity verification is a fixture boundary; no Firebase/Supabase production connection.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {once} from "node:events";
import express from "express";
import {createPickupApi as customerClient} from "../../../../customer-original-ui/src/pickup/client.ts";
import {createPickupApi as merchantClient} from "../../../src/pickup/client.ts";
import {authAdmin} from "../../dist/lib/firebaseAdmin.js";
import {supabaseAdmin} from "../../dist/lib/supabaseAdmin.js";
import {customerOrderRoutes,merchantOrderRoutes} from "../../dist/routes/orders.js";
import {pickupNotificationRoutes} from "../../dist/routes/pickupNotifications.js";
import {makeCatalogRouter,SupabaseCatalogRepository} from "../../dist/routes/catalog.js";
import riderRoutes from "../../dist/routes/riderOrders.js";
import {configureApiCacheSafety} from "../../dist/middleware/apiCacheSafety.js";
import {makePickupCreateRecoveryRouter} from "../../dist/routes/pickupCreateRecovery.js";
import {authenticateFirebase} from "../../dist/middleware/authenticateFirebase.js";
const [connection,bin,mode]=process.argv.slice(2);
if(!connection?.includes("hostaddr=127.0.0.1") || !bin)throw Error("Only explicit loopback fixture connections accepted.");
process.env.PICKUP_WRITES_ENABLED="true";
process.env.PICKUP_TEST_CUSTOMER_UID="customer";
const quote=value=>value===null ? "null" : "'"+String(value).replaceAll("'","''")+"'";
const ident=value=>{if(!/^[a-z_]+$/.test(value))throw Error("Unsafe identifier");return '"'+value+'"';};
const sql=statement=>execFileSync(bin,["-X","--no-password","-d",connection,"-v","ON_ERROR_STOP=1","-At","-c",statement],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
const jsonSql=statement=>JSON.parse(sql(statement) || "null");
const allowed=["orders","shops_with_availability","shops","menu_items","pickup_order_events","pickup_push_subscriptions","rider_profiles"];
let failDatabase=false;
let fixtureReadLimit=250;
supabaseAdmin.from=table=>{
 if(!allowed.includes(table))throw Error("Unexpected fixture table "+table);
 const where=[];let limit=fixtureReadLimit;let offset=0;let ordering=[];let single=false;let exactCount=false;
 const load=()=>{
  if(failDatabase)return {data:null,error:{message:"Simulated offline database"},count:null};
  // PostgREST count=exact describes all matching rows, NOT the returned page.
  // Derive both values in the same PostgreSQL statement and from the same
  // filtered dataset, including when the page contains zero rows.
  const filtered="select * from public."+ident(table)+(where.length ? " where "+where.join(" and ") : "");
  const page="select * from filtered"+(ordering.length ? " order by "+ordering.join(",") : "")+
   " limit "+limit+" offset "+offset;
  const result=jsonSql("with filtered as ("+filtered+") select jsonb_build_object('rows',"+
   "(select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) from ("+page+")q),"+
   "'count',"+(exactCount?"(select count(*) from filtered)":"null")+")");
  return {data:single ? result.rows[0] ?? null : result.rows,error:null,count:result.count};
 };
 const query={select:(_fields,options)=>{exactCount=options?.count==="exact";return query;},eq:(k,v)=>{where.push(ident(k)+"="+quote(v));return query;},
  is:(k,v)=>{where.push(ident(k)+(v===null ? " is null" : "="+quote(v)));return query;},
  in:(k,v)=>{where.push(ident(k)+" in ("+v.map(quote).join(",")+")");return query;},
  or:filter=>{
    // Emulate ONLY the fixed, server-authored unfinished filter. Never
    // interpolate arbitrary PostgREST expressions into SQL.
    if(filter!=="status.is.null,status.not.in.(cancelled,collected,delivered,completed)")
      throw Error("Unexpected pickup fixture filter");
    where.push('("status" is null or "status" not in (\'cancelled\',\'collected\',\'delivered\',\'completed\'))');
    return query;
  },
  order:(k,options)=>{ordering.push(ident(k)+(options?.ascending===false ? " desc" : " asc"));return query;},
  limit:n=>{limit=Number(n);return query;},
  range:(start,end)=>{
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end-start>=250)
      throw Error("Invalid synthetic inbox page");
    offset=start;limit=end-start+1;return query;
  },
  maybeSingle:async()=>{single=true;return load();},
  then:(resolve,reject)=>Promise.resolve().then(load).then(resolve,reject)};
 return query;
};
// Keep one SELECT per psql result so command tags cannot be mistaken for JSON.
supabaseAdmin.rpc=async(name,args)=>{
 if(failDatabase)return {data:null,error:{message:"Simulated offline database"}};
 const signatures={pickup_create_order_reserved:["p_uid","p_intent_hash","p_record"],
  pickup_create_recovery_read:["p_uid"],
  pickup_create_recovery_reserve:["p_uid","p_revision","p_key","p_hash"],
  pickup_create_recovery_resolve:["p_uid","p_revision","p_key","p_action","p_order_id"],
  pickup_order_command:["p_uid","p_order_id","p_action","p_command_id","p_expected_revision","p_reason","p_payment_method","p_handover_confirmed"]};
 if(!signatures[name])throw Error("Unexpected fixture RPC "+name);
 const parameters=signatures[name].map(key=>args[key]===null ? "null" : typeof args[key]==="object" ? quote(JSON.stringify(args[key]))+"::jsonb" :
  typeof args[key]==="boolean" || typeof args[key]==="number" ? String(args[key]) : quote(args[key]));
 try{
  const output=sql("set role service_role;select public."+ident(name)+"("+parameters.join(",")+");");
  return {data:JSON.parse(output.split("\n").filter(line=>line.startsWith("{")).at(-1)),error:null};
 }catch(error){return {data:null,error:{message:String(error.stderr).match(/ERROR:\s+([^\r\n]+)/)?.[1] ?? "Database error"}};}
};
authAdmin.verifyIdToken=async token=>{
 if(token.includes(".")) {
  try {token=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString()).sub;}catch{throw Error("Invalid fixture identity");}
 }
 if(!["customer","merchant","other-customer","other-merchant","rider"].includes(token))throw Error("Expired fixture identity");
 return {uid:token};
};
sql("insert into public.shops(id,owner_id,name,location,is_active,approval_status,lat,lng) values"+
 "('shop-my-kota-ivory-park','merchant','Journey fixture kitchen','Tembisa',true,'approved',-26.0,28.0),"+
 "('far','merchant','Far fixture kitchen','Tembisa',true,'approved',-27.0,28.0),"+
 "('closed','merchant','Closed fixture kitchen','Tembisa',false,'approved',-26.0,28.0),"+
 "('elsewhere','merchant','Outside fixture kitchen','Elsewhere',true,'approved',-26.0,28.0);"+
 "insert into public.menu_items values('journey-food','shop-my-kota-ivory-park','Fixture meal',30,true);"+
 "update public.menu_items set is_available=false where id='item';"+
 "update public.shops set pickup_payment_methods=ARRAY['cash','card_machine'] where id in ('shop-my-kota-ivory-park','far','closed','elsewhere');");
const app=express();
app.use((req,res,next)=>{const origin=req.headers.origin;if(origin && /^http:\/\/(?:127\.0\.0\.1|localhost):[0-9]+$/.test(origin))res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Access-Control-Allow-Headers","Content-Type,Authorization");res.setHeader("Access-Control-Allow-Methods","GET,POST,PUT,DELETE,OPTIONS");if(req.method==="OPTIONS"){res.sendStatus(204);return;}next();});
app.get("/__pickup_fixture/location",(_req,res)=>res.json({lat:-26,lng:28}));
configureApiCacheSafety(app);app.use(express.json());
app.use("/api/v1",pickupNotificationRoutes);app.use("/api/v1/orders",customerOrderRoutes);
app.use("/api/v1/pickup-create-recovery",makePickupCreateRecoveryRouter({rpc:(name,args)=>supabaseAdmin.rpc(name,args),authenticate:authenticateFirebase}));
app.use("/api/v1/merchant/orders",merchantOrderRoutes);
app.use("/api/v1/catalog",makeCatalogRouter(new SupabaseCatalogRepository(supabaseAdmin)));
app.use("/api/v1/rider/orders",riderRoutes);
const server=app.listen(mode==="serve" ? 4000 : 0,"127.0.0.1");await once(server,"listening");
if(mode==="serve") {
 const tokenFor=uid=>{
  const header=Buffer.from(JSON.stringify({alg:"none",typ:"JWT"})).toString("base64url");
  const payload=Buffer.from(JSON.stringify({sub:uid,user_id:uid,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,
   auth_time:Math.floor(Date.now()/1000),aud:"local-pickup-fixture",iss:"http://127.0.0.1:9099",firebase:{sign_in_provider:"password"}})).toString("base64url");
  return header+"."+payload+".fixture";
 };
 const auth=express();auth.use(express.json());auth.use(express.urlencoded({extended:false}));
 auth.use((req,res)=>{
  const origin=req.headers.origin;
  if(origin && /^http:\/\/(?:127\.0\.0\.1|localhost):[0-9]+$/.test(origin))res.setHeader("Access-Control-Allow-Origin",origin);
  res.setHeader("Access-Control-Allow-Headers",req.headers["access-control-request-headers"] || "Content-Type");
  if(req.method==="OPTIONS"){res.sendStatus(204);return;}
  if(req.path.endsWith("accounts:signInWithPassword")){
   const uid=req.body.email==="merchant@example.test" ? "merchant" : req.body.email==="customer@example.test" ? "customer" : null;
   if(!uid || req.body.password!=="fixture-pass-only"){res.status(400).json({error:{message:"INVALID_LOGIN_CREDENTIALS"}});return;}
   res.json({localId:uid,email:req.body.email,idToken:tokenFor(uid),refreshToken:"fixture-"+uid,expiresIn:"3600",registered:true});return;
  }
  if(req.path.endsWith("accounts:lookup")){
   let uid;try{uid=JSON.parse(Buffer.from(req.body.idToken.split(".")[1],"base64url").toString()).sub;}catch{res.sendStatus(400);return;}
   res.json({users:[{localId:uid,email:uid+"@example.test",emailVerified:true,providerUserInfo:[{providerId:"password",email:uid+"@example.test"}],createdAt:"1",lastLoginAt:"1"}]});return;
  }
  res.status(400).json({error:{message:"UNSUPPORTED_FIXTURE_AUTH_OPERATION"}});
 });
 const authServer=auth.listen(9099,"127.0.0.1");await once(authServer,"listening");
 console.log("LOCAL_PICKUP_FIXTURE_SERVERS_READY: API 4000, mock Firebase identity 9099; customer/merchant@example.test, fixture-pass-only");
 await new Promise(resolve=>{process.on("SIGINT",resolve);app.post("/__pickup_fixture/stop",(_req,res)=>{res.json({stopped:true});resolve();});});
 server.close();authServer.close();
 process.exit(0);
}
const base="http://127.0.0.1:"+server.address().port;
const customer=customerClient(base,async()=>"customer"),merchant=merchantClient(base,async()=>"merchant");
const other=customerClient(base,async()=>"other-customer"),otherMerchant=merchantClient(base,async()=>"other-merchant");
const command=(revision,extra={})=>({command_id:crypto.randomUUID(),expected_revision:revision,...extra});
const intent=()=>({contract_version:"pickup-v1",idempotency_key:crypto.randomUUID(),shop_id:"shop-my-kota-ivory-park",
 items:[{menu_item_id:"journey-food",quantity:2}],delivery_type:"collection",delivery_schedule_mode:"standard",
 payment_method:"cash",customer_details:{name:"Fixture customer",phone:"+27712345678"},launch_location:{lat:-26,lng:28}});
const readyBody=command(1);
async function reserve(request){
 const state=await customer.recovery();assert.equal(state.phase,"clear");
 const reserved=await customer.reserveRecovery({revision:state.revision,request});
 assert.equal(reserved.phase,"reserved");assert.equal(reserved.key,request.idempotency_key);
}
async function acknowledge(orderId){
 const state=await customer.recovery();assert.equal(state.phase,"committed");assert.equal(state.order_id,orderId);
 assert.equal((await customer.resolveRecovery({revision:state.revision,key:state.key,action:"acknowledge",order_id:orderId})).phase,"clear");
}
async function createAndAcknowledge(request){await reserve(request);const result=await customer.create(request);await acknowledge(result.order.id);return result;}

try {
 // Simulate a PostgREST row ceiling independently of the actual exact count.
 // A truncated list or single-shop menu must not reach either client's cache.
 sql("insert into public.menu_items values('journey-extra','shop-my-kota-ivory-park','Extra fixture meal',35,true);");
 fixtureReadLimit=1;
 try {
  await assert.rejects(()=>customer.shops({lat:-26,lng:28}),error=>error.status===503 && error.code==="CATALOG_INCOMPLETE");
  await assert.rejects(()=>customer.menu("shop-my-kota-ivory-park"),error=>error.status===503 && error.code==="CATALOG_INCOMPLETE");
 } finally {
  fixtureReadLimit=250;
  sql("delete from public.menu_items where id='journey-extra';");
 }
 const shops=await customer.shops({lat:-26,lng:28});
 assert(shops.shops.some(s=>s.id==="shop-my-kota-ivory-park"));
 assert(!shops.shops.some(s=>s.id==="far"));
 const closedShop=shops.shops.find(s=>s.id==="closed");
 const elsewhereShop=shops.shops.find(s=>s.id==="elsewhere");
 assert.equal(closedShop?.is_active,false,"Approved closed shops must remain browsable");
 assert.equal(elsewhereShop?.is_active,true,"Nearby approved shops must not be filtered by town name");
 assert.equal(elsewhereShop?.distance_km,0);
 assert.equal((await customer.menu("shop-my-kota-ivory-park")).menu_items[0].price,30);
 const body=intent(),preview=await customer.quote(body);
 assert.equal(preview.quote.total_minor,6000);assert.equal(preview.quote.service_fee_minor,0);assert.equal(preview.quote.delivery_fee_minor,0);
 const accepted={...body,consent:{currency:"ZAR",total_minor:preview.quote.total_minor,pricing_fingerprint:preview.quote.pricing_fingerprint}};
 await reserve(accepted);
 let lostStatus;
 const lost=customerClient(base,async()=>"customer",async(...args)=>{const response=await fetch(...args);lostStatus=response.status;throw Error("Simulated lost response after commit");});
 await assert.rejects(()=>lost.create(accepted),/Connection lost/);
 assert.equal(lostStatus,201);
 assert.equal((await customer.recovery()).phase,"committed");
 const created=await customer.create(accepted),id=created.order.id;
 assert.equal(created.replayed,true);
 await acknowledge(id);
 assert.equal(jsonSql("select count(*) from public.orders where idempotency_key="+quote(body.idempotency_key)),1);
 await assert.rejects(()=>other.create(accepted),error=>error.code==="PICKUP_TEST_NOT_ALLOWED" && error.status===403);
 const incoming=(await merchant.orders(true)).orders.find(o=>o.id===id);
 assert.equal(incoming.phone,"+27712345678");assert.equal(incoming.items[0].quantity,2);assert.equal(Number(incoming.total_price),60);
 await assert.rejects(()=>otherMerchant.command(id,"accept",command(0)),error=>error.code==="FORBIDDEN" && error.status===403);
 const acceptBody=command(0),acceptance=await merchant.command(id,"accept",acceptBody);
 assert.equal(acceptance.command_receipt.command_id,acceptBody.command_id);
 assert.equal(acceptance.command_receipt.order_id,id);assert.equal(acceptance.command_receipt.kind,"accepted");
 assert.equal(acceptance.command_receipt.revision,1);assert.equal(typeof acceptance.command_receipt.actor_uid,"string");
 assert.equal("command_hash" in acceptance.command_receipt,false);
 assert.equal((await customer.order(id)).order.status,"preparing");
 const readyReceipt=(await merchant.command(id,"ready",readyBody)).command_receipt;
 assert.equal(readyReceipt.command_id,readyBody.command_id);assert.equal(readyReceipt.revision,2);
 const readyReplay=await merchant.command(id,"ready",readyBody);
 assert.equal(readyReplay.replayed,true);assert.deepEqual(readyReplay.command_receipt,readyReceipt);
 const inbox=await customer.notifications();
 assert.equal(inbox.notifications.filter(n=>n.order_id===id).length,1);
 assert(!(await other.notifications()).notifications.some(n=>n.order_id===id));
 await assert.rejects(()=>merchant.command(id,"collect",command(2,{handover_confirmed:true})));
 await merchant.command(id,"payment-confirmation",command(2,{payment_method:"card_machine"}));
 assert.equal((await customer.order(id)).order.status,"ready_for_pickup");
 assert.equal((await customer.order(id)).order.payment_status,"paid");
 await assert.rejects(()=>merchant.command(id,"collect",command(3)));
 await merchant.command(id,"collect",command(3,{handover_confirmed:true}));
 const advancedReplay=await merchant.command(id,"ready",readyBody);
 assert.equal(advancedReplay.order.status,"collected");assert.equal(advancedReplay.order.revision,4);
 assert.deepEqual(advancedReplay.command_receipt,readyReceipt);
 const afterRefresh=customerClient(base,async()=>"customer");
 assert.equal((await afterRefresh.orders()).orders.find(o=>o.id===id).status,"collected");
 const receipt=await afterRefresh.order(id);
 assert.equal(receipt.events.length,5);
 assert.deepEqual(receipt.events.find(event=>event.kind==="payment_confirmed")?.details,
   {amount:60,currency:"ZAR",method:"card_machine"});
 assert.equal(receipt.order.payment_method,"card_machine");
 assert.ok(Number.isFinite(Date.parse(receipt.events.find(event=>event.kind==="collected")?.occurred_at)));
 await assert.rejects(()=>other.order(id),/Order not found/);
 await assert.rejects(()=>merchant.command(id,"accept",command(4)),/INVALID_ORDER_TRANSITION/);
 const cash=intent(),cashPrice=(await customer.quote(cash)).quote;
 const cashOrder=(await createAndAcknowledge({...cash,consent:{currency:"ZAR",total_minor:cashPrice.total_minor,
   pricing_fingerprint:cashPrice.pricing_fingerprint}})).order;
 await merchant.command(cashOrder.id,"accept",command(0));
 await merchant.command(cashOrder.id,"ready",command(1));
 await merchant.command(cashOrder.id,"payment-confirmation",command(2,{payment_method:"cash"}));
 await merchant.command(cashOrder.id,"collect",command(3,{handover_confirmed:true}));
 const cashReceipt=await customer.order(cashOrder.id);
 assert.equal(cashReceipt.order.status,"collected");
 assert.deepEqual(cashReceipt.events.find(event=>event.kind==="payment_confirmed")?.details,
   {amount:60,currency:"ZAR",method:"cash"});
 for(const action of ["cancel","reject"]) {
  const pending=intent(),price=await customer.quote(pending);
  const result=await createAndAcknowledge({...pending,consent:{currency:"ZAR",total_minor:price.quote.total_minor,pricing_fingerprint:price.quote.pricing_fingerprint}});
  await (action==="cancel" ? customer : merchant).command(result.order.id,action,command(0,{reason:"Fixture reason"}),action!=="cancel");
  assert.equal((await customer.order(result.order.id)).order.status,"cancelled");
 }
 failDatabase=true;
 await assert.rejects(()=>customer.quote(intent()));
 await assert.rejects(()=>merchant.orders(true));
 failDatabase=false;
 const countBefore=jsonSql("select count(*) from public.orders");
 sql("update public.menu_items set is_available=false where id='journey-food';");
 await assert.rejects(()=>customer.quote(intent()),/unavailable/);
 assert.equal(jsonSql("select count(*) from public.orders"),countBefore);
 assert.equal(jsonSql("select count(*) from public.orders where create_intent_hash is not null and (rider_id is not null or delivery_status<>'none' or delivery_type<>'collection')"),0);
 const expired=customerClient(base,async()=>"expired");
 await assert.rejects(()=>expired.orders());
 console.log("PICKUP_TWO_CLIENT_HTTP_POSTGRES_JOURNEY_PASSED");
 console.log("Verified customer receipts for cash and card terminal with server payment evidence and collection timestamp.");
 console.log("Verified: fixture auth; approved 4km discovery; real menu/quote; lost-response recovery; merchant ownership/contact; Preparing; Ready inbox dedupe/isolation; independent payment and handover; refresh/history; cancellation/rejection; failure guards; no Rider assignment.");
}finally{server.close();await once(server,"close");}
