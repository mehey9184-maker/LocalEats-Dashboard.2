import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {once} from "node:events";
import {makePickupMealReviewsRouter,pickupMealReviewsEnabled} from "./pickupMealReviews.js";
import type {RequestHandler} from "express";
const id="00000000-0000-4000-8000-000000000001";
const calls:{name:string,args:Record<string,unknown>}[]=[];
const auth:RequestHandler=(req,_res,next)=>{Object.assign(req,{authUser:{uid:"customer-a",email:null,isAnonymous:req.headers.authorization==="guest"}});next();};
const rpc=async(name:string,args:Record<string,unknown>)=>{
 calls.push({name,args});
 if(name==="pickup_meal_review_prompt")return {data:{order_id:id,restaurant_name:"Example restaurant",collected_at:"2026-12-22T18:00:00Z",available_at:"2026-12-22T18:20:00Z"},error:null};
 if(args.p_order_id!==id)return {data:null,error:{message:"REVIEW_NOT_ELIGIBLE"}};
 return {data:{status:args.p_action==="later"?"later":args.p_action==="skip"?"skipped":"submitted",available_at:args.p_action==="later"?"2026-12-22T19:20:00Z":null},error:null};
};
async function exercise(enabled:boolean,fn:(base:string)=>Promise<void>){const app=express();app.use(express.json());app.use("/reviews",makePickupMealReviewsRouter({rpc,authenticate:auth,enabled:()=>enabled}));const server=app.listen(0,"127.0.0.1");try{await once(server,"listening");const addr=server.address();if(!addr||typeof addr==="string")throw Error("no port");await fn("http://127.0.0.1:"+addr.port+"/reviews");}finally{server.close();}}
async function send(url:string,body?:unknown,authorization="customer"){const r=await fetch(url,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",authorization},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json() as Record<string,unknown>,cache:r.headers.get("cache-control")};}
test("explicit capability is off and no query runs until enabled",async()=>{assert.equal(pickupMealReviewsEnabled(),false);calls.length=0;await exercise(false,async base=>{assert.equal((await send(base+"/prompt")).status,503);assert.equal((await send(base+"/"+id,{action:"submit",rating:5})).status,503);});assert.equal(calls.length,0);});
test("reads and writes bind identity from verified auth; malformed and anonymous requests cannot call DB",async()=>{calls.length=0;await exercise(true,async base=>{
 const p=await send(base+"/prompt");assert.equal(p.status,200);assert.equal(p.cache,"no-store");assert.deepEqual(calls[0].args,{p_uid:"customer-a"});
 assert.equal((await send(base+"/prompt",undefined,"guest")).status,401);
 assert.equal((await send(base+"/"+id,{action:"submit",rating:5,uid:"other"})).status,400);
 assert.equal((await send(base+"/"+id,{action:"submit",rating:0})).status,400);
 assert.equal((await send(base+"/"+id,{action:"later",rating:4})).status,400);
 assert.equal((await send(base+"/"+id,{action:["later"]})).status,400);
 assert.equal(calls.length,1);
 const later=await send(base+"/"+id,{action:"later"});assert.equal(later.body.status,"later");assert.equal(calls.at(-1)?.args.p_uid,"customer-a");
 const review=await send(base+"/"+id,{action:"submit",rating:4,comment:"Good"});assert.equal(review.body.status,"submitted");
 const refused=await send(base+"/00000000-0000-4000-8000-000000000002",{action:"skip"});assert.equal(refused.status,404);
 });});
