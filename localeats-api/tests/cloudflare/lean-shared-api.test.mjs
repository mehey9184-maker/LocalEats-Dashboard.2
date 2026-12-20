// Credential-free original Express app integration. Only fake provider calls, no network outside loopback.
import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import * as serverModule from "../../dist/server.js";
import * as admissionModule from "../../dist/middleware/apiAdmission.js";
import {authAdmin} from "../../dist/lib/firebaseAdmin.js";
import {supabaseAdmin} from "../../dist/lib/supabaseAdmin.js";

test("independent original apps await one shared admission backend before Firebase and before ownership reads",async()=>{
 assert.equal(typeof serverModule.createApiApp,"function","original app must expose an admission-injected factory");
 assert.equal(typeof admissionModule.createSharedApiAdmission,"function","shared admission must be mounted in original middleware");
 const {createApiApp}=serverModule,{createSharedApiAdmission,DEFAULT_LIMITS}=admissionModule;
 assert.deepEqual(DEFAULT_LIMITS,{all:1200,auth:600,read:240,write:60,quote:60,notifications:30,pushTest:5,maxKeys:4096,windowMs:60000});
 assert.equal(process.env.LOCALEATS_PREVIEW_READ_ONLY,"true");
 assert.equal(process.env.PICKUP_WRITES_ENABLED,"false");
 assert.equal(process.env.DELIVERY_WRITES_ENABLED,"false");
 const originalVerify=authAdmin.verifyIdToken,originalFrom=supabaseAdmin.from;
 let verifications=0,reads=0,mode="ok",debits=[],denyKind=null;
 Object.assign(authAdmin,{verifyIdToken:async(token,checkRevoked)=>{
  assert.equal(checkRevoked,true);verifications++;
  if(token==="revoked")throw Error("revoked");
  return {uid:token==="alias"?"merchant":token,firebase:{sign_in_provider:"password"}};
 }});
 Object.assign(supabaseAdmin,{from:(table)=>{
  const filters=[];
  const result=()=>{
   reads++;
   if(table==="shops")return {data:filters.some(([k,v])=>k==="owner_id"&&v==="merchant")?[{id:"shop-A",owner_id:"merchant",archived_at:null,approval_status:"approved",availability_revision:1,is_active:false}]:[],error:null};
   assert.equal(table,"shops_with_availability");
   return {data:{id:"shop-A",name:"Shop A",archived_at:null,approval_status:"approved",is_active:false,effective_is_active:false,availability_revision:1},error:null};
  };
  const q={select:()=>q,eq:(k,v)=>{filters.push([k,v]);return q;},is:(k,v)=>{filters.push([k,v]);return q;},limit:()=>q,maybeSingle:async()=>result(),then:(resolve)=>Promise.resolve(result()).then(resolve)};
  return q;
 }});
 const take=async(kind,actor)=>{
  await Promise.resolve();debits.push([kind,actor]);
  if(denyKind===kind){
   if(mode==="throw")throw Error("private fixture fault");
   if(mode==="malformed")return {allowed:true,retryAfter:20};
   return {allowed:false,retryAfter:60};
  }
  return {allowed:true,retryAfter:0};
 };
 const a=createApiApp(createSharedApiAdmission(take)).listen(0,"127.0.0.1");
 const b=createApiApp(createSharedApiAdmission(take)).listen(0,"127.0.0.1");
 await Promise.all([once(a,"listening"),once(b,"listening")]);
 const request=(srv,route="/api/v1/merchant/shop",token="merchant",extra={})=>fetch("http://127.0.0.1:"+srv.address().port+route,{headers:{Authorization:"Bearer fb-"+token,...extra}});
 const check=async(res,status,code)=>{assert.equal(res.status,status,`Unexpected ${res.status}: ${await res.clone().text()}`);if(code)assert.equal((await res.json()).code,code);else await res.text();};
 try{
  await check(await request(a),200);
  assert.deepEqual(debits,[["all",""],["auth",""],["read","merchant"]]);
  debits=[];await check(await request(b,undefined,"alias",{"x-uid":"forged","x-forwarded-for":"192.0.2.1"}),200);
  assert.deepEqual(debits,[["all",""],["auth",""],["read","merchant"]]);
  debits=[];await check(await request(a,undefined,"other",{"x-uid":"merchant"}),404);
  assert.deepEqual(debits,[["all",""],["auth",""],["read","other"]]);
  debits=[];const readsBefore=reads;await check(await request(a,undefined,"revoked"),401);assert.equal(reads,readsBefore);assert.deepEqual(debits,[["all",""],["auth",""]]);
  for(const kind of ["all","auth","read"]){
   for(const variant of ["deny","throw","malformed"]){
    denyKind=kind;mode=variant;const before=[verifications,reads];debits=[];
    const res=await request(b);
    assert.equal(res.headers.get("cache-control"),"no-store");
    assert.ok(Number(res.headers.get("retry-after"))>0);
    await check(res,variant==="deny"?429:503,variant==="deny"?"RATE_LIMITED":"ADMISSION_UNAVAILABLE");
    assert.equal(reads,before[1],"no downstream read after denied/invalid/unavailable admission");
    assert.equal(verifications,before[0]+(kind==="read"?1:0));
    assert.equal(debits.filter(([k])=>k===kind).length,1,"no replay/fallback");
   }
  }
  denyKind=null;mode="ok";debits=[];
  await check(await request(a,"/health","merchant",{Origin:"https://untrusted.invalid"}),403);assert.equal(debits.length,0);
  await check(await request(a,"/health","merchant",{Origin:"https://www.localeatssa.co.za"}),403);assert.equal(debits.length,0);
  await check(await fetch("http://127.0.0.1:"+b.address().port+"/api/v1/orders",{method:"OPTIONS",headers:{Origin:"https://lean-preview.invalid","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"}}),204);assert.equal(debits.length,0);
  const before=[verifications,reads];await check(await fetch("http://127.0.0.1:"+a.address().port+"/api/v1/orders",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer fb-merchant"},body:"{}"}),503,"PREVIEW_READ_ONLY");
  assert.deepEqual([verifications,reads],before);
 }finally{
  Object.assign(authAdmin,{verifyIdToken:originalVerify});Object.assign(supabaseAdmin,{from:originalFrom});
  for(const s of [a,b]){s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
 }
});
