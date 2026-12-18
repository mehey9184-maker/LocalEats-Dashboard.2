// Run only inside loopback-only namespace. Miniflare is loaded from ephemeral pinned Wrangler install.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {DEFAULT_LIMITS,createWindowBudget} from "../../dist/middleware/apiAdmission.js";
assert.deepEqual(DEFAULT_LIMITS,{all:1200,auth:600,read:240,write:60,quote:60,notifications:30,pushTest:5,maxKeys:4096,windowMs:60000});
const require=createRequire(import.meta.url);
const tool=process.argv[2];
const {Miniflare}=await import(pathToFileURL(require.resolve("miniflare",{paths:[tool]})).href);
const store=await fs.mkdtemp(path.join(os.tmpdir(),"pg8-do-"));
const coordinator=await fs.readFile(new URL("./pg8-coordinator.SYNTHETIC_ONLY.mjs",import.meta.url),"utf8");
const ingress=await fs.readFile(new URL("./pg8-ingress.SYNTHETIC_ONLY.mjs",import.meta.url),"utf8");
const routes=(name)=>({name,modules:true,script:ingress,compatibilityDate:"2025-12-01",durableObjects:{BUDGET:{className:"SharedBudget",scriptName:"coordinator",useSQLite:true}}});
const opts={host:"127.0.0.1",port:0,durableObjectsPersist:store,workers:[{name:"coordinator",modules:true,script:coordinator,compatibilityDate:"2025-12-01",durableObjects:{BUDGET:{className:"SharedBudget",useSQLite:true}}},routes("ingress-a"),routes("ingress-b")]};
let mf=new Miniflare(opts);let a,b;
async function connect(){a=await mf.getWorker("ingress-a");b=await mf.getWorker("ingress-b");}
const stats={requests:0,calls:0,rowsRead:0,rowsWritten:0};
async function hit(i,scenario,route="/health",method="GET",token=null,headers={}){
 const h={"x-pg8-fixture":scenario,...headers};if(token)h.Authorization="Bearer fb-"+token;
 const res=await (i%2?a:b).fetch("http://pg8.fixture.invalid"+route,{method,headers:h});
 const body=await res.json();stats.requests++;stats.calls+=body.calls||0;stats.rowsRead+=body.rowsRead||0;stats.rowsWritten+=body.rowsWritten||0;
 if(res.status===429){assert.equal(body.code,"RATE_LIMITED");assert.ok(Number(res.headers.get("Retry-After"))>0);}
 if(res.status===503){assert.equal(body.code,"ADMISSION_UNAVAILABLE");assert.equal(res.headers.get("Cache-Control"),"no-store");}
 return {status:res.status,body,headers:res.headers};
}
const batch=async(n,fn)=>{let result=[];for(let i=0;i<n;i+=24){const chunk=await Promise.all(Array.from({length:Math.min(24,n-i)},(_,j)=>fn(i+j)));result.push(...chunk);}return result;};
const statuses=(list,status)=>assert.ok(list.every(x=>x.status===status),JSON.stringify(list.filter(x=>x.status!==status).slice(0,2)));
try{
 await connect();
 // Two named Worker entrypoints share one atom, not two budgets.
 const started=Date.now();
 const all=await batch(1203,i=>hit(i,"all"));
 assert.equal(all.filter(x=>x.status===200).length,1200);assert.equal(all.filter(x=>x.status===429).length,3);
 assert.ok(Date.now()-started<55000);
 console.log("PG8_SHARED_ALL_CAP_PASS admitted=1200 denied=3 across_workers=2");
 // Persistence across a complete workerd/Miniflare restart in the same private temp directory.
 await mf.dispose();mf=new Miniflare(opts);await connect();
 assert.equal((await hit(1,"all")).status,429);
 assert.ok(Date.now()-started<60000);
 console.log("PG8_RESTART_PERSISTED_EXHAUSTION_PASS");
 const auth=await batch(601,i=>hit(i,"auth","/api/v1/orders","GET","fixture-revoked"));
 assert.equal(auth.filter(x=>x.status===401).length,600);assert.equal(auth.filter(x=>x.status===429).length,1);
 assert.equal((await hit(0,"auth")).status,200);
 console.log("PG8_SHARED_AUTH_CAP_PASS invalid_or_revoked=600 denied=1");
 // Case, query and trailing-slash categorization; separate per-actor categories; no trust in caller actor header.
 const cats=[["/api/v1/orders","GET",240],["/api/v1/orders/quote?x=1","POST",60],["/api/v1/orders","POST",60],["/API/v1/NOTIFICATIONS/","GET",30],["/api/v1/push-subscriptions/fake/test","POST",5]];
 for(const [route,method,cap] of cats){
   statuses(await batch(cap,i=>hit(i,"actor",route,method,"fixture-a")),200);
   assert.equal((await hit(0,"actor",route,method,"fixture-a",{"x-uid":"fixture-b"})).status,429);
   assert.equal((await hit(1,"actor",route,method,"fixture-b")).status,200);
 }
 assert.equal((await hit(1,"actor","/api/v1/merchant/orders","GET","fixture-merchant")).status,200);
 assert.equal((await hit(0,"owner","/api/v1/merchant/orders","GET","fixture-a",{"x-uid":"fixture-merchant"})).status,403);
 assert.equal((await hit(1,"owner","/api/v1/merchant/orders","GET","fixture-revoked")).status,401);
 assert.equal((await hit(0,"owner","/api/v1/merchant/orders","GET","fixture-merchant")).status,200);
 assert.equal((await hit(0,"owner","/health","GET",null,{Origin:"https://untrusted.invalid"})).status,403);
 assert.equal((await hit(0,"owner","/health","OPTIONS")).status,200);
 console.log("PG8_ACTOR_CATEGORY_AND_MOCK_REVOCATION_OWNER_PASS caps=240,60,60,30,5");
 // Fail closed, no retry / bypass; an already debited lost response is conservative.
 assert.equal((await hit(0,"fault","/health","GET",null,{"x-pg8-fault":"before-debit"})).status,503);
 assert.equal((await hit(1,"fault","/health","GET",null,{"x-pg8-fault":"lost-response"})).status,503);
 const fault=await batch(1200,i=>hit(i,"fault"));
 assert.equal(fault.filter(x=>x.status===200).length,1199);assert.equal(fault.filter(x=>x.status===429).length,1);
 console.log("PG8_FAIL_CLOSED_LOST_DEBIT_PASS");
 // Direct internal-only deterministic oracle against the original implementation.
 const ns=await mf.getDurableObjectNamespace("BUDGET","coordinator");
 const stub=ns.get(ns.idFromName("oracle"));
 let now=1700000000000;
 const reference=createWindowBudget(DEFAULT_LIMITS.maxKeys,DEFAULT_LIMITS.windowMs,()=>now);
 const h=i=>i.toString(16).padStart(64,"0");
 for(let i=0;i<4096;i++){
   const k=h(i);const expected=reference.take("read:"+k,240);const d=await stub.takeAt("read",k,now);
   assert.deepEqual({allowed:d.allowed,retryAfter:d.retryAfter},expected);
 }
 const denied=await stub.takeAt("read",h(4096),now);
 assert.deepEqual({allowed:denied.allowed,retryAfter:denied.retryAfter},reference.take("read:"+h(4096),240));
 now+=60000;
 const expired=await stub.takeAt("read",h(4096),now);
 assert.deepEqual({allowed:expired.allowed,retryAfter:expired.retryAfter},reference.take("read:"+h(4096),240));
 assert.equal(expired.allowed,true);
 console.log("PG8_FIXED_WINDOW_BOUNDED_KEYS_ORACLE_PASS slots=4096 expiry=60000");
 console.log("PG8_LOCAL_LOGICAL_COST "+JSON.stringify(stats));
 console.log("PG8_SCOPE synthetic fake authentication/ownership, not hosted CPU, genuine Firebase, FCM or mounted API");
}finally{await mf.dispose();await fs.rm(store,{recursive:true,force:true});}
