import test from "node:test";
import assert from "node:assert/strict";
import express,{type RequestHandler} from "express";
import {once} from "node:events";
import type {AddressInfo} from "node:net";
import {createAdminOverviewRouter,canReadAdminOverview} from "./adminOverview.js";
import type {SuperAdminRequest} from "../middleware/authorizeSuperAdmin.js";
const auth:RequestHandler=(req,res,next)=>{const uid=req.header("x-test-uid");if(!uid){res.sendStatus(401);return;}(req as SuperAdminRequest).authUser={uid,email:null};next()};
const role:RequestHandler=(req,res,next)=>{const r=req as SuperAdminRequest;if(r.authUser?.uid==="normal"){res.sendStatus(403);return;}r.adminUser={firebase_uid:r.authUser!.uid,role:"super_admin"};next()};
const payload={as_of:"2026-12-24T05:00:00.000Z",days:7,timezone:"Africa/Johannesburg",period_start:"2026-12-18",period_end:"2026-12-24",profile_records:2,registered_auth_accounts:null,signup_series:null,shops:{total:2,approved_active:1,pending_review:1},orders:{total:1,pending:1,preparing:0,ready:0,collected_paid:0,cancelled:0,other:0},order_series:Array.from({length:7},(_,i)=>({date:"2026-12-"+(18+i),orders:i===6?1:0})),email:"PRIVATE"};
async function run(path="",uid:string|null="owner",owner:string|null="owner",overrides:Record<string,unknown>={},fail=false){
 const calls:unknown[]=[];const app=express();app.use("/overview",createAdminOverviewRouter(async(actor,days)=>{calls.push({actor,days});if(fail)throw Error("PRIVATE");return {...payload,...overrides}},auth,role,()=>owner));
 const s=app.listen(0,"127.0.0.1");await once(s,"listening");try{const r=await fetch("http://127.0.0.1:"+(s.address() as AddressInfo).port+"/overview"+path,{headers:uid?{"x-test-uid":uid}:{}});return {status:r.status,headers:r.headers,body:await r.text(),calls}}finally{s.close();await once(s,"close")}
}
test("overview default-off, exact owner and active admin required before one aggregate read",async()=>{
 for(const [uid,owner,code] of [[null,"owner",401],["normal","owner",403],["different-admin","owner",403],["owner",null,503]] as const){const r=await run("",uid,owner);assert.equal(r.status,code);assert.equal(r.calls.length,0);}
 assert.equal(canReadAdminOverview("owner",{}),false);assert.equal(canReadAdminOverview("owner",{ADMIN_OWNER_OVERVIEW_ENABLED:"true",ADMIN_USER_DIRECTORY_OWNER_UID:"owner"}),true);assert.equal(canReadAdminOverview("other",{ADMIN_OWNER_OVERVIEW_ENABLED:"true",ADMIN_USER_DIRECTORY_OWNER_UID:"owner"}),false);
});
test("one RPC, bounded period, allowlisted projection and unknown registration facts",async()=>{
 const r=await run("?days=7");assert.equal(r.status,200);assert.deepEqual(r.calls,[{actor:"owner",days:7}]);assert.equal(r.headers.get("cache-control"),"no-store");const j=JSON.parse(r.body);assert.equal(j.overview.profile_records,2);assert.equal(j.overview.registered_auth_accounts,null);assert.equal(j.overview.signup_series,null);assert.equal(j.overview.orders.total,1);assert.doesNotMatch(r.body,/PRIVATE|email/);
 for(const path of ["?days=365","?days=7&days=30","?uid=normal"]){const bad=await run(path);assert.equal(bad.status,400);assert.equal(bad.calls.length,0);}
});
test("malformed/mismatched provider result or failure cannot masquerade as zero dashboard",async()=>{
 for(const value of [{profile_records:-1},{registered_auth_accounts:5},{order_series:[]},{orders:{...payload.orders,total:9}},{order_series:payload.order_series.map(x=>({...x,date:"2026-12-24"}))}]){const r=await run("","owner","owner",value);assert.equal(r.status,503);assert.doesNotMatch(r.body,/PRIVATE/);}
 assert.equal((await run("","owner","owner",{},true)).status,503);
});
test("warm aggregate hits preserve per-request auth, force refresh, and local invalidation",async()=>{
 const {createOverviewCache}=await import("../lib/adminOverviewCache.js");
 let reads=0,checks=0,enabled=true,configured:string|null="owner";
 const authCount:RequestHandler=(req,res,next)=>{checks++;auth(req,res,next)};
 const cache=createOverviewCache<unknown>();
 const app=express();app.use("/overview",createAdminOverviewRouter(async()=>{reads++;return payload},authCount,role,()=>configured,()=>enabled,cache));
 const s=app.listen(0,"127.0.0.1");await once(s,"listening");
 try{const base="http://127.0.0.1:"+(s.address() as AddressInfo).port+"/overview";
  const call=async(q="",uid="owner")=>fetch(base+q,{headers:{"x-test-uid":uid}});
  for(let i=0;i<3;i++){const r=await call();assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store")}
  assert.equal(reads,1);assert.equal(checks,3);
  assert.equal((await call("","other-admin")).status,403);assert.equal(reads,1);
  assert.equal((await call("?refresh=1")).status,200);assert.equal(reads,2);
  assert.equal((await call("?refresh=2")).status,400);assert.equal(reads,2);
  cache.invalidate();assert.equal((await call()).status,200);assert.equal(reads,3);
  configured=null;assert.equal((await call()).status,503);assert.equal(reads,3);
  configured="owner";enabled=false;assert.equal((await call()).status,200);assert.equal(reads,4);
 }finally{s.close();await once(s,"close")}
});
