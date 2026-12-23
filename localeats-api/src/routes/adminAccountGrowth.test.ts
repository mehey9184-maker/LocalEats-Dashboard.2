import test from "node:test";
import assert from "node:assert/strict";
import {buildAccountGrowth,createAdminAccountGrowthRouter} from "./adminAccountGrowth.js";
import type {SuperAdminRequest} from "../middleware/authorizeSuperAdmin.js";
import express,{type RequestHandler} from "express";
import {once} from "node:events";
import type {AddressInfo} from "node:net";
const now=Date.parse("2026-12-23T22:30:00Z"); // 24 Dec SAST
const users=[
 {disabled:false,metadata:{creationTime:"2026-12-23T22:10:00Z",lastSignInTime:"2026-12-23T22:10:00Z"},email:"PRIVATE",passwordHash:"PRIVATE"},
 {disabled:true,metadata:{creationTime:"2026-12-17T22:05:00Z",lastSignInTime:"2026-12-17T21:59:00Z"},email:"PRIVATE"},
 {disabled:false,metadata:{creationTime:"2026-11-01T00:00:00Z",lastSignInTime:"invalid"},uid:"PRIVATE"},
 {disabled:false,metadata:{creationTime:"invalid",lastSignInTime:"2027-01-01T00:00:00Z"},uid:"PRIVATE"},
];
test("complete one-page aggregate counts Firebase accounts, local signup days and sign-ins, no raw identity",()=>{
 const g=buildAccountGrowth({users},now);assert.equal(g.registered_accounts,4);assert.equal(g.disabled_accounts,1);assert.equal(g.recent_sign_ins,1);assert.equal(g.unknown_signup_dates,1);
 assert.equal(g.signup_series.length,30);assert.deepEqual(g.signup_series.at(-1),{date:"2026-12-24",signups:1});
 assert.equal(g.signup_series.reduce((n,x)=>n+x.signups,0),2);assert.equal(g.signup_series.find(x=>x.date==="2026-12-18")?.signups,1);
 assert.doesNotMatch(JSON.stringify(g),/PRIVATE|email|password|uid/);
});
test("larger or partial identity directory cannot masquerade as complete account totals",()=>{
 assert.throws(()=>buildAccountGrowth({users,pageToken:"next"},now),/INCOMPLETE_ACCOUNT_DIRECTORY/);
 assert.throws(()=>buildAccountGrowth({users:Array.from({length:1001},()=>users[0])},now),/INCOMPLETE_ACCOUNT_DIRECTORY/);
});
const auth:RequestHandler=(req,res,next)=>{const uid=req.header("x-test-uid");if(!uid){res.sendStatus(401);return;}(req as SuperAdminRequest).authUser={uid,email:null};next()};
const role:RequestHandler=(req,res,next)=>{const r=req as SuperAdminRequest;if(r.authUser?.uid==="ordinary"){res.sendStatus(403);return;}r.adminUser={firebase_uid:r.authUser!.uid,role:"super_admin"};next()};
async function call(uid:string|null="owner",owner:string|null="owner",partial=false,path=""){
 const calls:number[]=[];const app=express();app.use("/growth",createAdminAccountGrowthRouter(async limit=>{calls.push(limit);return {users,...(partial?{pageToken:"next"}:{})}},auth,role,()=>owner,()=>now));const s=app.listen(0,"127.0.0.1");await once(s,"listening");try{const r=await fetch("http://127.0.0.1:"+(s.address() as AddressInfo).port+"/growth"+path,{headers:uid?{"x-test-uid":uid}:{}});return {status:r.status,body:await r.text(),cache:r.headers.get("cache-control"),calls}}finally{s.close();await once(s,"close")}
}
test("authorization, explicit one request, and incomplete response",async()=>{
 for(const [uid,owner,status] of [[null,"owner",401],["ordinary","owner",403],["other-admin","owner",403],["owner",null,503]] as const){const r=await call(uid,owner);assert.equal(r.status,status);assert.equal(r.calls.length,0)}
 const r=await call();assert.equal(r.status,200);assert.deepEqual(r.calls,[1000]);assert.equal(r.cache,"no-store");assert.doesNotMatch(r.body,/PRIVATE/);
 const partial=await call("owner","owner",true);assert.equal(partial.status,503);assert.doesNotMatch(partial.body,/registered_accounts|next/);assert.deepEqual(partial.calls,[1000]);
 const invalid=await call("owner","owner",false,"?uid=someone");assert.equal(invalid.status,400);assert.equal(invalid.calls.length,0);
});
test("warm process limits explicit growth reloads without further provider reads",async()=>{
 let calls=0;const app=express();
 app.use("/growth",createAdminAccountGrowthRouter(async()=>{calls++;return {users}},auth,role,()=>"owner",()=>now));
 const s=app.listen(0,"127.0.0.1");await once(s,"listening");
 try{const url="http://127.0.0.1:"+(s.address() as AddressInfo).port+"/growth";
  for(let i=0;i<3;i++)assert.equal((await fetch(url,{headers:{"x-test-uid":"owner"}})).status,200);
  const r=await fetch(url,{headers:{"x-test-uid":"owner"}});assert.equal(r.status,429);assert.equal(calls,3);assert.ok(Number(r.headers.get("retry-after"))>0);
 }finally{s.close();await once(s,"close")}
});
