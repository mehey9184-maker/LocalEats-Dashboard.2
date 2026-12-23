import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express, { type RequestHandler } from "express";
import type { AddressInfo } from "node:net";
import { createAdminUserRouter, canReadAdminUsers, type DirectoryProvider } from "./adminUsers.js";
import type { SuperAdminRequest } from "../middleware/authorizeSuperAdmin.js";

const user = { uid:"test-customer",email:"sample@example.invalid",displayName:"Sample customer",disabled:false,emailVerified:true,metadata:{creationTime:"Wed, 23 Dec 2026 10:00:00 GMT",lastSignInTime:"Wed, 23 Dec 2026 12:00:00 GMT"}, passwordHash:"NEVER",passwordSalt:"NEVER",phoneNumber:"NEVER",customClaims:{secret:"NEVER"} };
const auth:RequestHandler=(req,res,next)=>{const uid=req.header("x-test-uid");if(!uid){res.sendStatus(401);return;}(req as SuperAdminRequest).authUser={uid,email:null};next()};
const role:RequestHandler=(req,res,next)=>{const r=req as SuperAdminRequest;if(r.authUser?.uid==="ordinary"){res.sendStatus(403);return;}r.adminUser={firebase_uid:r.authUser!.uid,role:"super_admin"};next()};
async function exercise(path:string,opts:{uid?:string|null;enabled?:boolean;method?:string;body?:unknown;fail?:boolean}={}){
  const calls:unknown[]=[];
  const provider:DirectoryProvider={
    async listUsers(n, cursor){calls.push(["list",n,cursor]);if(opts.fail)throw Error("PRIVATE");return {users:[user],pageToken:"next-page"};},
    async getUser(uid){calls.push(["uid",uid]);if(uid==="missing")throw Object.assign(Error("PRIVATE"),{code:"auth/user-not-found"});return user;},
    async getUserByEmail(email){calls.push(["email",email]);return user;},
  };
  const app=express();app.use(express.json());app.use("/users",createAdminUserRouter(provider,auth,role,()=>opts.enabled===false?null:"owner"));
  const srv=app.listen(0,"127.0.0.1");await once(srv,"listening");
  try{const response=await fetch("http://127.0.0.1:"+(srv.address() as AddressInfo).port+"/users"+path,{method:opts.method??"GET",headers:{"content-type":"application/json",...(opts.uid===null?{}:{"x-test-uid":opts.uid??"owner"})},...(opts.body===undefined?{}:{body:JSON.stringify(opts.body)})});return {status:response.status,headers:response.headers,body:await response.text(),calls}}finally{srv.close();await once(srv,"close")}
}
test("directory requires server verified active admin AND exact configured owner; disabled makes zero provider calls",async()=>{
 for(const [opts,status] of [[{uid:null},401],[{uid:"ordinary"},403],[{uid:"other-admin"},403],[{enabled:false},503]] as const){const r=await exercise("",opts);assert.equal(r.status,status);assert.equal(r.calls.length,0);}
 assert.equal(canReadAdminUsers("owner",{}),false);assert.equal(canReadAdminUsers("owner",{ADMIN_USER_DIRECTORY_ENABLED:"true",ADMIN_USER_DIRECTORY_OWNER_UID:"owner"}),true);assert.equal(canReadAdminUsers("other",{ADMIN_USER_DIRECTORY_ENABLED:"true",ADMIN_USER_DIRECTORY_OWNER_UID:"owner"}),false);
});
test("one bounded page, explicit public-to-owner projection, no credentials or phone, true metadata and unknown plan",async()=>{
 const r=await exercise("?limit=2&cursor=page");assert.equal(r.status,200);assert.deepEqual(r.calls,[["list",2,"page"]]);assert.equal(r.headers.get("cache-control"),"no-store");
 const j=JSON.parse(r.body);assert.deepEqual(j.users,[{uid:"test-customer",email:"sample@example.invalid",name:"Sample customer",disabled:false,email_verified:true,created_at:"2026-12-23T10:00:00.000Z",last_sign_in_at:"2026-12-23T12:00:00.000Z",plan:null}]);assert.equal(j.next_cursor,"next-page");assert.doesNotMatch(r.body,/NEVER|password|customClaims/);
});
test("invalid requests fail before provider; exact lookup uses body rather than URL; missing is empty",async()=>{
 for(const path of ["?limit=51","?limit=0","?limit=1&limit=2","?email=abc","?cursor="]){const r=await exercise(path);assert.equal(r.status,400);assert.equal(r.calls.length,0);}
 const r=await exercise("/search",{method:"POST",body:{kind:"email",value:"sample@example.invalid"}});assert.equal(r.status,200);assert.deepEqual(r.calls,[["email","sample@example.invalid"]]);
 const m=await exercise("/search",{method:"POST",body:{kind:"uid",value:"missing"}});assert.deepEqual(JSON.parse(m.body).users,[]);
 const bad=await exercise("/search",{method:"POST",body:{kind:"uid",value:"x",role:"super_admin"}});assert.equal(bad.status,400);assert.equal(bad.calls.length,0);
});
test("provider failures sanitize details; no mutation routes",async()=>{
 const r=await exercise("",{fail:true});assert.equal(r.status,503);assert.doesNotMatch(r.body,/PRIVATE/);
 const p=await exercise("/test-customer",{method:"PATCH",body:{disabled:true}});assert.equal(p.status,404);assert.equal(p.calls.length,0);
});
test("summary projection and on-demand exact details are owner gated and backward compatible",async()=>{
 const result=await exercise("?limit=2&view=summary");assert.equal(result.status,200);const j=JSON.parse(result.body);
 assert.deepEqual(j.users,[{uid:"test-customer",email:"sample@example.invalid",name:"Sample customer",disabled:false}]);
 assert.deepEqual(result.calls,[["list",2,null]].map(([a,b,c])=>[a,b,c===null?undefined:c]));
 const search=await exercise("/search",{method:"POST",body:{kind:"email",value:"sample@example.invalid",view:"summary"}});assert.equal(search.status,200);assert.equal(JSON.parse(search.body).users[0].created_at,undefined);
 const d=await exercise("/details",{method:"POST",body:{uid:"test-customer"}});assert.equal(d.status,200);assert.equal(JSON.parse(d.body).user.created_at,"2026-12-23T10:00:00.000Z");assert.deepEqual(d.calls,[["uid","test-customer"]]);assert.doesNotMatch(d.body,/NEVER|password/);
 const bad=await exercise("/details",{uid:"other-admin",method:"POST",body:{uid:"test-customer"}});assert.equal(bad.status,403);assert.equal(bad.calls.length,0);
 const invalid=await exercise("/details",{method:"POST",body:{uid:"test-customer",role:"super_admin"}});assert.equal(invalid.status,400);assert.equal(invalid.calls.length,0);
 const missing=await exercise("/details",{method:"POST",body:{uid:"missing"}});assert.equal(missing.status,404);assert.doesNotMatch(missing.body,/PRIVATE/);
 const invalidView=await exercise("?view=all");assert.equal(invalidView.status,400);assert.equal(invalidView.calls.length,0);
});

test("embedded ASCII control characters are rejected before exact lookup or details",async()=>{
 for(const code of [0,9,10,31,127]){
  const value="test"+String.fromCharCode(code)+"customer";
  for(const [path,body] of [["/search",{kind:"uid",value}],["/details",{uid:value}]] as const){
   const r=await exercise(path,{method:"POST",body});assert.equal(r.status,400);assert.equal(r.calls.length,0);
  }
 }
});
