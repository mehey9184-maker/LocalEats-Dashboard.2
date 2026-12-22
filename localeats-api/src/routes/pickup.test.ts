process.env.PICKUP_WRITES_ENABLED="true";
process.env.PICKUP_TEST_CUSTOMER_UID="customer";
import {legacyOrderGuard} from "../legacyOrderGuard.js";
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {once} from "node:events";
import type {AddressInfo} from "node:net";
import {request as httpRequest} from "node:http";
import {authAdmin} from "../lib/firebaseAdmin.js";
import {supabaseAdmin} from "../lib/supabaseAdmin.js";
import {customerOrderRoutes,merchantOrderRoutes} from "./orders.js";
import {pickupNotificationRoutes} from "./pickupNotifications.js";
import {configureApiCacheSafety} from "../middleware/apiCacheSafety.js";
const id="550e8400-e29b-41d4-a716-446655440000";
test("mounted pickup API authenticates, scopes inbox/subscriptions and uses atomic persistence",async()=>{
  const originalFrom=supabaseAdmin.from,originalRpc=supabaseAdmin.rpc,originalVerify=authAdmin.verifyIdToken;
  const reads:Array<{table:string;filters:Array<[string,unknown]>}>=[],rpcCalls:Array<[string,Record<string,unknown>]> = [];
  let persisted=false,unavailable=false,orderShop="shop-my-kota-ivory-park",orderCustomer="customer",subscription:Record<string,unknown>|undefined;
  let catalogShop="shop-my-kota-ivory-park";
  const checkedTokens:Array<{token:string;checkRevoked:boolean|undefined}>=[];
  Object.assign(authAdmin,{verifyIdToken:async(token:string,checkRevoked?:boolean)=>{
    checkedTokens.push({token,checkRevoked});
    if(token==="expired" || (checkRevoked===true && ["revoked","disabled"].includes(token))) throw Error("synthetic provider denial");
    return {uid:token,firebase:{sign_in_provider:token==="anonymous"?"anonymous":"password"}};
  }});
  Object.assign(supabaseAdmin,{rpc:async(name:string,args:Record<string,unknown>)=>{
    rpcCalls.push([name,args]);
    if(unavailable) return {data:null,error:{message:"offline"}};
    if(args.p_uid==="other") return {data:null,error:{message:"FORBIDDEN"}};
    return {data:{order:{id,user_id:orderCustomer,shop_id:orderShop,status:"pending",payment_status:"unpaid",create_intent_hash:"a".repeat(64)},replayed:false},error:null};
  }});
  Object.assign(supabaseAdmin,{from:(table:string)=>{
    const filters:Array<[string,unknown]>=[];reads.push({table,filters});
    const result=()=>({data:["shops","shops_with_availability"].includes(table) ? {id:catalogShop,owner_id:"merchant",name:"Shop",location:"Tembisa",is_active:true,effective_is_active:true,availability_revision:0,approval_status:"approved",archived_at:null,lat:-26,lng:28} :
      table==="menu_items" ? [{id:"item",shop_id:catalogShop,name:"Meal",price:25,is_available:true}] :
      table==="pickup_order_events" ? [] : persisted ? {id,shop_id:orderShop,user_id:orderCustomer,delivery_type:"collection",create_intent_hash:"a".repeat(64)} : null,error:null});
    type FixtureResult=ReturnType<typeof result>;
    type FixtureQuery={
      select:()=>FixtureQuery;eq:(key:string,value:unknown)=>FixtureQuery;
      in:(key:string,value:unknown)=>FixtureQuery;order:()=>FixtureQuery;limit:()=>FixtureQuery;
      is:()=>FixtureQuery;neq:()=>FixtureQuery;
      maybeSingle:()=>Promise<FixtureResult>;
      then:(resolve:(value:FixtureResult)=>unknown,reject:(reason:unknown)=>unknown)=>Promise<unknown>;
      upsert:(record:Record<string,unknown>)=>FixtureQuery;update:()=>FixtureQuery;
    };
    const query:FixtureQuery={select:()=>query,eq:(key:string,value:unknown)=>{filters.push([key,value]);return query;},
      in:(key:string,value:unknown)=>{filters.push([key,value]);return query;},order:()=>query,limit:()=>query,is:()=>query,neq:()=>query,
      maybeSingle:async()=>result(),then:(resolve:(value:FixtureResult)=>unknown,reject:(reason:unknown)=>unknown)=>Promise.resolve(result()).then(resolve,reject),
      upsert:(record:Record<string,unknown>)=>{subscription=record;return query;},update:()=>query};
    return query;
  }});
  const app=express();configureApiCacheSafety(app);app.use(legacyOrderGuard);app.use(express.json());
  app.use("/api/v1",pickupNotificationRoutes);app.use("/api/v1/orders",customerOrderRoutes);app.use("/api/v1/merchant/orders",merchantOrderRoutes);
  const server=app.listen(0,"127.0.0.1");await once(server,"listening");
  const call=(path:string,uid?:string,body?:unknown,method="POST"):Promise<{status:number;body:Record<string,unknown> & {quote:{total_minor:number;pricing_fingerprint:string;[key:string]:unknown};order:Record<string,unknown>};cache:unknown}>=>new Promise((resolve,reject)=>{
    const req=httpRequest({host:"127.0.0.1",port:(server.address() as AddressInfo).port,path,method,headers:{"Content-Type":"application/json",...(uid ? {Authorization:`Bearer fb-${uid}`} : {})}},res=>{
      let text="";res.on("data",chunk=>{text+=chunk;});res.on("end",()=>resolve({status:res.statusCode!,body:JSON.parse(text),cache:res.headers["cache-control"]}));
    });req.on("error",reject);req.end(body ? JSON.stringify(body) : undefined);
  });
  const input={contract_version:"pickup-v1",idempotency_key:id,shop_id:"shop-my-kota-ivory-park",items:[{menu_item_id:"item",quantity:1}],delivery_type:"collection",
    delivery_schedule_mode:"standard",payment_method:"cash",customer_details:{name:"Customer",phone:"+27712345678"},launch_location:{lat:-26,lng:28}};
  try {
    assert.equal((await call("/api/v1/orders/quote",undefined,input)).status,401);
    assert.equal((await call("/api/v1/orders/quote","expired",input)).status,401);
    // Revoked and disabled identities must be rejected before any business read or RPC.
    for(const token of ["revoked","disabled"]){
      const beforeReads=reads.length,beforeWrites=rpcCalls.length;
      for(const [path,method,body] of [
        ["/api/v1/orders/quote","POST",input],
        ["/api/v1/orders","POST",input],
        ["/api/v1/orders","GET",undefined],
        ["/api/v1/merchant/orders/"+id+"/payment-confirmation","POST",{command_id:id,expected_revision:2,payment_method:"cash"}],
        ["/api/v1/notifications","GET",undefined],
        ["/api/v1/push-subscriptions/"+id,"PUT",{fcm_token:"synthetic-device-token-123",permission_granted:true}]
      ] as const){
        assert.equal((await call(path,token,body,method)).status,401);
      }
      assert.equal(reads.length,beforeReads);assert.equal(rpcCalls.length,beforeWrites);
      assert.equal(checkedTokens.filter(x=>x.token===token&&x.checkRevoked===true).length,6);
    }
    const beforeMalformed=checkedTokens.length;
    for(const token of [" ","two tokens"]) assert.equal((await call("/api/v1/orders/quote",token,input)).status,401);
    assert.equal(checkedTokens.length,beforeMalformed);
    // Old deployed API clients must fail before catalog reads or any persistence attempt.
    for (const path of ["/api/v1/orders", "/api/v1/orders/quote"]) {
      const beforeReads=reads.length, beforeWrites=rpcCalls.length;
      const rejected=await call(path,"customer",{shop_id:"shop-my-kota-ivory-park",items:[{menu_item_id:"item",quantity:1}],total_price:1});
      assert.equal(rejected.status,426);
      assert.equal(rejected.body.success,false);
      assert.equal(rejected.body.code,"PICKUP_CONTRACT_REQUIRED");
      assert.equal(rejected.body.order,undefined);
      assert.equal(reads.length,beforeReads);assert.equal(rpcCalls.length,beforeWrites);
    }
    const quote=await call("/api/v1/orders/quote","customer",input);
    assert.equal(quote.status,200);assert.equal(quote.body.quote.total_minor,2500);assert.equal(quote.cache,"no-store");
    assert.equal(quote.body.quote.can_submit, true);
    const otherQuote = await call("/api/v1/orders/quote", "other", input);
    assert.equal(otherQuote.status, 200);
    assert.equal(otherQuote.body.quote.can_submit, false);
    process.env.PICKUP_WRITES_ENABLED = "false";
    const disabledQuote = await call("/api/v1/orders/quote", "customer", input);
    assert.equal(disabledQuote.status, 200);
    assert.equal(disabledQuote.body.quote.can_submit, false);
    process.env.PICKUP_WRITES_ENABLED = "true";
    assert.equal(Number(rpcCalls.length), 0);
    const consent={currency:"ZAR",total_minor:quote.body.quote.total_minor,pricing_fingerprint:quote.body.quote.pricing_fingerprint};
    // Every denied creation must stop before reads, pricing, replay or RPC persistence.
    for(const scenario of ["shop","customer","absent","disabled"]){
      const before=rpcCalls.length, beforeReads=reads.length;
      if(scenario==="absent")delete process.env.PICKUP_TEST_CUSTOMER_UID;
      if(scenario==="disabled")process.env.PICKUP_WRITES_ENABLED="false";
      const denied=await call("/api/v1/orders",scenario==="customer"?"other":"customer",{...input,shop_id:scenario==="shop"?"other-shop":input.shop_id,consent});
      assert.equal(denied.status,["shop","customer"].includes(scenario)?403:503);
      assert.equal(rpcCalls.length,before);assert.equal(reads.length,beforeReads);
      process.env.PICKUP_TEST_CUSTOMER_UID="customer";process.env.PICKUP_WRITES_ENABLED="true";
    }
    const created=await call("/api/v1/orders","customer",{...input,consent});
    assert.equal(created.status,201);assert.equal(created.body.order.create_intent_hash,undefined);
    assert.equal(rpcCalls[0]![0],"pickup_create_order");assert.equal(rpcCalls[0]![1].p_uid,"customer");
    persisted=true;
    for(const action of ["accept","ready","reject","payment-confirmation","collect"]){
      const before=rpcCalls.length;
      const body={command_id:id,expected_revision:0,payment_method:"cash",handover_confirmed:true,reason:"Fixture reason"};
      assert.equal((await call(`/api/v1/merchant/orders/${id}/${action}`,"other",body)).status,403);
      for(const mismatch of ["shop","customer","absent","disabled"]){
        orderShop=mismatch==="shop"?"other-shop":input.shop_id;
        orderCustomer=mismatch==="customer"?"other":"customer";
        if(mismatch==="absent")delete process.env.PICKUP_TEST_CUSTOMER_UID;
        if(mismatch==="disabled")process.env.PICKUP_WRITES_ENABLED="false";
        const denied=await call(`/api/v1/merchant/orders/${id}/${action}`,"merchant",body);
        assert.equal(denied.status,["absent","disabled"].includes(mismatch)?503:403);
        process.env.PICKUP_TEST_CUSTOMER_UID="customer";process.env.PICKUP_WRITES_ENABLED="true";
      }
      assert.equal(rpcCalls.length,before);
      orderShop=input.shop_id;orderCustomer="customer";
    }
    orderShop="other-shop";const before=rpcCalls.length;
    assert.equal((await call(`/api/v1/orders/${id}/cancel`,"customer",{command_id:id,expected_revision:0,reason:"Fixture reason"})).status,403);
    assert.equal(rpcCalls.length,before);orderShop=input.shop_id;
    assert.equal((await call(`/api/v1/merchant/orders/${id}/payment-confirmation`,"merchant",{command_id:id,expected_revision:2})).status,400);
    assert.equal((await call(`/api/v1/merchant/orders/${id}/payment-confirmation`,"other",{command_id:id,expected_revision:2,payment_method:"cash"})).status,403);
    unavailable=true;
    assert.equal((await call(`/api/v1/merchant/orders/${id}/collect`,"merchant",{command_id:id,expected_revision:3,handover_confirmed:true})).status,503);
    unavailable=false;
    assert.equal((await call("/api/v1/notifications","customer",undefined,"GET")).status,200);
    assert.deepEqual(reads.filter(r=>r.table==="pickup_order_events").at(-1)?.filters,[["recipient_uid","customer"],["kind",["ready","collected"]]]);
    assert.equal((await call(`/api/v1/push-subscriptions/${id}`,"customer",{fcm_token:"synthetic-device-token-123",permission_granted:true,user_id:"other"},"PUT")).status,400);
    assert.equal((await call(`/api/v1/push-subscriptions/${id}`,"customer",{fcm_token:"synthetic-device-token-123",permission_granted:true},"PUT")).status,200);
    assert.equal(subscription?.user_id,"customer");

    // The real launch path accepts registered customers at listed real shops,
    // without changing the original controlled test or allowing a guest order.
    process.env.PICKUP_PUBLIC_ORDERING_ENABLED="true";
    process.env.PUBLIC_CATALOG_PILOT_SHOP_IDS="real-vendor,shop-my-kota-ivory-park";
    catalogShop="real-vendor";orderShop=catalogShop;orderCustomer="new-customer";persisted=false;
    const publicInput={...input,shop_id:catalogShop};
    const publicQuote=await call("/api/v1/orders/quote","new-customer",publicInput);
    assert.equal(publicQuote.status,200);assert.equal(publicQuote.body.quote.can_submit,true);
    assert.equal((await call("/api/v1/orders/quote","another-customer",publicInput)).body.quote.can_submit,true);
    assert.equal((await call("/api/v1/orders/quote","anonymous",publicInput)).body.quote.can_submit,false);
    const publicConsent={currency:"ZAR",total_minor:publicQuote.body.quote.total_minor,pricing_fingerprint:publicQuote.body.quote.pricing_fingerprint};
    const writesBeforePublic=rpcCalls.length;
    assert.equal((await call("/api/v1/orders","anonymous",{...publicInput,consent:publicConsent})).status,403);
    assert.equal((await call("/api/v1/orders","new-customer",{...input,consent:publicConsent})).status,403);
    assert.equal((await call("/api/v1/orders","new-customer",{...publicInput,shop_id:"unpublished",consent:publicConsent})).status,403);
    assert.equal(rpcCalls.length,writesBeforePublic);
    const publicCreated=await call("/api/v1/orders","new-customer",{...publicInput,consent:publicConsent});
    assert.equal(publicCreated.status,201);
    assert.equal(rpcCalls.at(-1)?.[1].p_uid,"new-customer");
    persisted=true;
    // Unpublishing a vendor stops new orders without stranding existing ones.
    delete process.env.PUBLIC_CATALOG_PILOT_SHOP_IDS;
    assert.equal((await call("/api/v1/orders/quote","new-customer",publicInput)).body.quote.can_submit,false);
    persisted=false;
    assert.equal((await call("/api/v1/orders","new-customer",{...publicInput,consent:publicConsent})).status,403);
    persisted=true;
    const cancel={command_id:id,expected_revision:0,reason:"Fixture cancellation"};
    assert.equal((await call(`/api/v1/orders/${id}/cancel`,"new-customer",cancel)).status,200);
    assert.equal((await call(`/api/v1/orders/${id}/cancel`,"other",cancel)).status,403);
  } finally {
    delete process.env.PICKUP_PUBLIC_ORDERING_ENABLED;
    delete process.env.PUBLIC_CATALOG_PILOT_SHOP_IDS;
    supabaseAdmin.from=originalFrom;supabaseAdmin.rpc=originalRpc;authAdmin.verifyIdToken=originalVerify;
    server.close();await once(server,"close");
  }
});
