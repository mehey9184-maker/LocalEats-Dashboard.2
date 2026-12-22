import test from "node:test";
import assert from "node:assert/strict";
import {createMenuWriter} from "./menuContract.js";
const newId="123e4567-e89b-42d3-a456-426614174000";
const changes={name:"Kota",price:25.50,category:"Kotas",description:"Freshly prepared",is_available:true};
const request={shop_id:"shop-a",item_id:newId,operation:"create",changes};
test("only authenticated nonanonymous owner identity reaches the persistence RPC",async()=>{
 let call:unknown;
 const writer=createMenuWriter(async args=>{call=args;return {data:{id:newId,shop_id:"shop-a",...changes},error:null};});
 assert.equal((await writer(undefined,request)).status,401);
 assert.equal((await writer({uid:"a",isAnonymous:true},request)).status,401);
 assert.equal(call,undefined);
 const result=await writer({uid:"owner-a"},request);
 assert.equal(result.status,200);assert.deepEqual(call,{p_uid:"owner-a",p_shop_id:"shop-a",p_item_id:newId,p_operation:"create",p_changes:changes,p_expected:null});
});
test("invalid prices, unknown fields, owner injection and incomplete creates fail before database",async()=>{
 let calls=0;const writer=createMenuWriter(async()=>{calls++;return {data:null,error:null};});
 for(const input of [{...request,owner_id:"other"},{...request,changes:{...changes,stock_quantity:3}},{...request,changes:{...changes,price:-1}},{...request,changes:{...changes,price:2.123}},{...request,changes:{...changes,price:"10"}},{...request,changes:{price:10}},{...request,item_id:"not-a-uuid"}])assert.equal((await writer({uid:"a"},input)).status,400);
 assert.equal(calls,0);
});
test("only acknowledged same-shop same-item returned fields count as persisted",async()=>{
 const user={uid:"owner-a"};const patch={shop_id:"shop-a",item_id:"known-item",operation:"update",changes:{price:30},expected:{price:25}};
 for(const data of [null,{id:"wrong",shop_id:"shop-a",price:30},{id:"known-item",shop_id:"shop-b",price:30},{id:"known-item",shop_id:"shop-a",price:29}])assert.equal((await createMenuWriter(async()=>({data,error:null}))(user,patch)).status,503);
 const denied=await createMenuWriter(async()=>({data:null,error:{message:"MENU_FORBIDDEN"}}))(user,patch);assert.equal(denied.status,403);
 assert.equal((await createMenuWriter(async()=>({data:{id:"known-item",shop_id:"shop-a",price:30},error:null}))(user,patch)).status,200);
});
