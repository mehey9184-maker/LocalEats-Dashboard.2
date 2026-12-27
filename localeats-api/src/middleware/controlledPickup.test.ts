import test from "node:test";
import assert from "node:assert/strict";
import {assertControlledPickup,CONTROLLED_PICKUP_SHOP} from "./controlledPickup.js";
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

const pilot={PICKUP_WRITES_ENABLED:"true",PICKUP_VENDOR_PILOT_ENABLED:"true",PICKUP_VENDOR_PILOT_SHOP_ID:"fictional-real-vendor",PICKUP_VENDOR_PILOT_CUSTOMER_UID:"fixture-pilot-customer",PICKUP_TEST_CUSTOMER_UID:"fixture-customer"};
const pilotRecord={shop_id:"fictional-real-vendor",user_id:"fixture-pilot-customer"};
test("explicit vendor pilot admits exactly one fictional vendor and one registered test customer",()=>{
 assert.doesNotThrow(()=>assertControlledPickup(pilotRecord,pilot));
 for(const order of [{...pilotRecord,shop_id:"another-fictional-vendor"},{...pilotRecord,user_id:"other"},{...pilotRecord,user_id:undefined},record])
  assert.throws(()=>assertControlledPickup(order,pilot),(e:unknown)=>hasCode(e,"PICKUP_TEST_NOT_ALLOWED"));
});
test("vendor pilot is default off and cannot accidentally activate via configuration alone",()=>{
 for(const flag of [undefined,"false"])assert.throws(()=>assertControlledPickup(pilotRecord,{...pilot,PICKUP_VENDOR_PILOT_ENABLED:flag}),(e:unknown)=>hasCode(e,"PICKUP_TEST_NOT_ALLOWED"));
 for(const flag of [undefined,"false","TRUE"])assert.throws(()=>assertControlledPickup(pilotRecord,{...pilot,PICKUP_WRITES_ENABLED:flag}),(e:unknown)=>hasCode(e,"PICKUP_WRITES_DISABLED"));
});
test("malformed opt-in, shop or customer fails closed including legacy fallback",()=>{
 const badConfigs=[{...pilot,PICKUP_VENDOR_PILOT_ENABLED:"TRUE"},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:undefined},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:" a "},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:CONTROLLED_PICKUP_SHOP},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:"*"},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:"vendor\n"},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:"shop-a,shop-b"},{...pilot,PICKUP_VENDOR_PILOT_SHOP_ID:"a".repeat(101)},{...pilot,PICKUP_VENDOR_PILOT_CUSTOMER_UID:undefined},{...pilot,PICKUP_VENDOR_PILOT_CUSTOMER_UID:"a\nb"}];
 for(const config of badConfigs)for(const candidate of [pilotRecord,record])
  assert.throws(()=>assertControlledPickup(candidate,config),(e:unknown)=>hasCode(e,"PICKUP_TEST_ALLOWLIST_REQUIRED"));
});
