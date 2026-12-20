import test from "node:test";
import assert from "node:assert/strict";
import {assertControlledPickup,assertPickupAdmission,CONTROLLED_PICKUP_SHOP,publicPickupShopIds} from "./controlledPickup.js";
const hasCode=(value:unknown,code:string):boolean=>
 typeof value==="object" && value!==null && "code" in value && value.code===code;
const record={shop_id:CONTROLLED_PICKUP_SHOP,user_id:"fixture-customer"};
const env={PICKUP_WRITES_ENABLED:"true",PICKUP_TEST_CUSTOMER_UID:"fixture-customer"};
test("exact designated shop and configured customer pass",()=>assert.doesNotThrow(()=>assertControlledPickup(record,env)));
test("wrong shop/customer denied even with the global switch enabled",()=>{
 for(const order of [{...record,shop_id:"other"},{...record,user_id:"other"},{shop_id:CONTROLLED_PICKUP_SHOP}])assert.throws(()=>assertControlledPickup(order,env),(e:unknown)=>hasCode(e,"PICKUP_TEST_NOT_ALLOWED"));
});
test("missing or malformed test identity is default-deny and not disclosed",()=>{
 for(const uid of [undefined,""," ","fixture-customer ","a".repeat(129),"fixture\ncustomer"]){const config={...env,PICKUP_TEST_CUSTOMER_UID:uid};assert.throws(()=>assertControlledPickup(record,config),(e:unknown)=>hasCode(e,"PICKUP_TEST_ALLOWLIST_REQUIRED") && e instanceof Error && !e.message.includes("fixture-customer"));}
});
test("global switch remains required",()=>{
 for(const flag of [undefined,"false","1","TRUE"])assert.throws(()=>assertControlledPickup(record,{...env,PICKUP_WRITES_ENABLED:flag}),(e:unknown)=>hasCode(e,"PICKUP_WRITES_DISABLED"));
});
test("public pickup admits registered customer IDs at configured real vendors, retaining controlled mode by default",()=>{
 const publicEnv={...env,PICKUP_PUBLIC_ORDERING_ENABLED:"true",PUBLIC_CATALOG_PILOT_SHOP_IDS:`real-shop,${CONTROLLED_PICKUP_SHOP},invalid shop`};
 const publicOrder={shop_id:"real-shop",user_id:"new-customer"};
 assert.deepEqual([...publicPickupShopIds(publicEnv)],["real-shop"]);
 assert.doesNotThrow(()=>assertPickupAdmission(publicOrder,publicEnv));
 assert.doesNotThrow(()=>assertPickupAdmission({...publicOrder,user_id:"another-customer"},publicEnv));
 assert.throws(()=>assertPickupAdmission(publicOrder,env),(e:unknown)=>hasCode(e,"PICKUP_TEST_NOT_ALLOWED"));
 assert.throws(()=>assertPickupAdmission(publicOrder,{...publicEnv,PICKUP_WRITES_ENABLED:"false"}),(e:unknown)=>hasCode(e,"PICKUP_WRITES_DISABLED"));
 for(const order of [record,{...publicOrder,shop_id:"unknown"},{...publicOrder,user_id:""}])
  assert.throws(()=>assertPickupAdmission(order,publicEnv),(e:unknown)=>hasCode(e,"PICKUP_PUBLIC_NOT_ALLOWED"));
});
test("public mode with zero real vendors rejects new orders but lets owned existing orders finish",()=>{
 const publicEnv={PICKUP_WRITES_ENABLED:"true",PICKUP_PUBLIC_ORDERING_ENABLED:"true"};
 const existing={shop_id:"previously-published",user_id:"customer"};
 assert.throws(()=>assertPickupAdmission(existing,publicEnv),(e:unknown)=>hasCode(e,"PICKUP_PUBLIC_NOT_ALLOWED"));
 assert.doesNotThrow(()=>assertPickupAdmission(existing,publicEnv,true));
 assert.throws(()=>assertPickupAdmission(record,publicEnv,true),(e:unknown)=>hasCode(e,"PICKUP_PUBLIC_NOT_ALLOWED"));
});
