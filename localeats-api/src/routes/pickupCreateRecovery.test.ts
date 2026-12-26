import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRecoveryState} from "../orders/pickupCreateRecovery.js";
const key="550e8400-e29b-41d4-a716-446655440000";
test("recovery projection requires exact state and does not leak private fields",()=>{
 assert.deepEqual(parseRecoveryState({phase:"committed",revision:2,key,order_id:key,private_data:"x"}),{phase:"committed",revision:2,key,order_id:key});
 for(const x of [{phase:"clear",revision:0,key,order_id:null},{phase:"reserved",revision:1,key,order_id:key},{phase:"committed",revision:1,key,order_id:null},{phase:"clear",revision:-1,key:null,order_id:null}])assert.throws(()=>parseRecoveryState(x));
});
test("SQL wrapper serializes create with explicit reservation before original authoritative function",()=>{
 const sql=readFileSync(new URL("../../../supabase/drafts/pickup_create_recovery.sql",import.meta.url),"utf8");
 assert.match(sql,/alter function public\.pickup_create_order\(text,text,jsonb\) rename to pickup_create_order_recovery_internal/i);
 assert.match(sql,/for update[\s\S]*PICKUP_RECOVERY_REQUIRED[\s\S]*pickup_create_order_recovery_internal[\s\S]*phase='committed'/i);
 assert.match(sql,/enable row level security/i);
 assert.match(sql,/revoke all on function public\.pickup_create_order_recovery_internal[\s\S]*service_role/i);
});

import express from "express";
import type {AddressInfo} from "node:net";
import {once} from "node:events";
import {makePickupCreateRecoveryRouter} from "./pickupCreateRecovery.js";
import type {AuthenticatedRequest} from "../middleware/authenticateFirebase.js";
test("authenticated recovery route uses only verified account, bounds shape and keeps mutations gated",async()=>{
 const calls:Array<{name:string,args:Record<string,unknown>}>=[];
 const oldFlag=process.env.PICKUP_WRITES_ENABLED;
 process.env.PICKUP_WRITES_ENABLED="false";
 const app=express();app.use(express.json());
 app.use("/",makePickupCreateRecoveryRouter({authenticate:(req,res,next)=>{
  const token=req.headers.authorization;if(token==="fixture"){(req as AuthenticatedRequest).authUser={uid:"fixture-account",email:null};}
  else if(token==="anonymous"){(req as AuthenticatedRequest).authUser={uid:"fixture-anon",email:null,isAnonymous:true};}
  next();
 },rpc:async(name,args)=>{calls.push({name,args});return {data:{phase:"clear",revision:0,key:null,order_id:null},error:null};}}));
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 const url="http://127.0.0.1:"+(server.address() as AddressInfo).port;
 try{
  assert.equal((await fetch(url)).status,401);
  assert.equal((await fetch(url,{headers:{authorization:"anonymous"}})).status,401);
  assert.equal((await fetch(url+"?uid=other",{headers:{authorization:"fixture"}})).status,400);
  const status=await fetch(url,{headers:{authorization:"fixture"}});
  assert.equal(status.status,200);assert.equal(status.headers.get("cache-control"),"no-store");
  assert.deepEqual(calls,[{name:"pickup_create_recovery_read",args:{p_uid:"fixture-account"}}]);
  for(const action of ["reserve","resolve"])assert.equal((await fetch(url+"/"+action,{method:"POST",headers:{authorization:"fixture","Content-Type":"application/json"},body:"{}"})).status,503);
  assert.equal(calls.length,1);
 }finally{if(oldFlag===undefined)delete process.env.PICKUP_WRITES_ENABLED;else process.env.PICKUP_WRITES_ENABLED=oldFlag;await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});
