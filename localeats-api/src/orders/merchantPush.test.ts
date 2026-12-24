import test from "node:test";
import assert from "node:assert/strict";
import {tryMerchantPickupPush, type MerchantPushLookup} from "./merchantPush.js";

const order={id:"00000000-0000-4000-8000-000000003301",shop_id:"shop-a",status:"pending",delivery_type:"collection"};
const installationId="00000000-0000-4000-8000-000000000001";
const lookup:MerchantPushLookup={
  findOwner:async shopId=>shopId==="shop-a" ? "owner-a" : null,
  findTokens:async owner=>owner==="owner-a" ? [{token:"synthetic-token-"+("x".repeat(25)),installationId}] : [],
};

test("new committed pickup sends exactly one merchant wake-up, no token leaks",async()=>{
 const sent:string[]=[];
 const r=await tryMerchantPickupPush(lookup,order,false,async(token,id,data)=>{
   assert.equal(id,order.id);assert.equal(data.installation_id,installationId);sent.push(token);
 });
 assert.deepEqual(r,{attempted:1,accepted:1});
 assert.equal(sent.length,1);
});
test("idempotent replay, delivery or wrong status never send new-order push",async()=>{
 let sends=0;const send=async()=>{sends++;};
 assert.deepEqual(await tryMerchantPickupPush(lookup,order,true,send),{attempted:0,accepted:0});
 await tryMerchantPickupPush(lookup,{...order,delivery_type:"delivery"},false,send);
 await tryMerchantPickupPush(lookup,{...order,status:"collected"},false,send);
 assert.equal(sends,0);
});
test("merchant devices are scoped to the persisted shop owner",async()=>{
 let sends=0;
 const unknown=await tryMerchantPickupPush(lookup,{...order,shop_id:"not-owned"},false,async()=>{sends++;});
 assert.deepEqual(unknown,{attempted:0,accepted:0});
 assert.equal(sends,0);
});
test("FCM failure does not reject the committed order or report delivery",async()=>{
 const r=await tryMerchantPickupPush(lookup,order,false,async()=>{throw Error("synthetic push outage");});
 assert.deepEqual(r,{attempted:1,accepted:0});
});
test("multiple active devices are capped and delivery is best-effort",async()=>{
 const many:MerchantPushLookup={
  findOwner:async()=> "owner",
  findTokens:async()=> Array.from({length:10},(_,i)=>({token:"fake-token-"+i+"x".repeat(25),installationId:`00000000-0000-4000-8000-${String(i).padStart(12,"0")}`}))
 };
 let sends=0;
 const r=await tryMerchantPickupPush(many,order,false,async()=>{sends++;});
 assert.deepEqual(r,{attempted:5,accepted:5});
 assert.equal(sends,5);
});

test("shop context travels within the existing owner read and only the approved media host is used",async()=>{
 const cover="https://res.cloudinary.com/qar6mljr/image/upload/v123/shop-cover.jpg";
 let reads=0;
 const contextLookup={findOwner:async()=>{reads++;return {uid:"owner-a",shop_name:"My-Kota",shop_cover_url:cover}},findTokens:lookup.findTokens} as unknown as MerchantPushLookup;
 const result=await tryMerchantPickupPush(contextLookup,order,false,(async (...args:unknown[])=>{
  assert.deepEqual(args[2],{installation_id:installationId,shop_name:"My-Kota",shop_cover_url:"https://res.cloudinary.com/qar6mljr/image/upload/w_400,q_auto,f_auto/v123/shop-cover.jpg"});
 }) as Parameters<typeof tryMerchantPickupPush>[3]);
 assert.equal(reads,1);
 assert.equal(result.accepted,1);
});

test("unsafe images and misleading shop names are omitted; old sender context stays optional",async()=>{
 for(const shop_cover_url of ["https://evil.invalid/a.png","https://res.cloudinary.com/other/image/upload/v1/p.png","https://res.cloudinary.com/qar6mljr/image/fetch/https://evil.invalid/a.png","https://res.cloudinary.com/qar6mljr/image/upload/v1/a.jpg?token=secret"]){
  const ctx={findOwner:async()=>({uid:"owner-a",shop_name:"bad\nname",shop_cover_url}),findTokens:lookup.findTokens};
  const result=await tryMerchantPickupPush(ctx,order,false,async(_t,_o,data)=>{assert.deepEqual(data,{installation_id:installationId})});
  assert.equal(result.accepted,1);
 }
});

test("invalid or missing device scopes never send a merchant event",async()=>{
 const invalid={findOwner:lookup.findOwner,findTokens:async()=>[{token:"fictional-token-"+"x".repeat(30),installationId:"invalid"}]};
 const result=await tryMerchantPickupPush(invalid,order,false,async()=>{assert.fail("Unscoped device must not send")});
 assert.deepEqual(result,{attempted:0,accepted:0});
});
