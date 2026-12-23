import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {makePickupRecoveryTriggerRouter,pickupBackgroundRecoveryEnabled} from "./pickupRecoveryTrigger.js";
import {createApiAdmission,DEFAULT_LIMITS,safeApiError} from "../middleware/apiAdmission.js";
import {previewReadOnlyGate} from "../middleware/previewReadOnlyGate.js";
import {drainScheduledPickupPush} from "../orders/pickupPush.js";
import type {RpcClient} from "../orders/pickupService.js";

const secret="fa".repeat(32); // synthetic only
const path="/api/v1/internal/pickup-recovery";
type Result={status:"processed"|"unavailable";recipients:number};
async function exercise(config:{enabled:boolean;secret?:string;run:()=>Promise<Result>;writeLimit?:number},fn:(url:string)=>Promise<void>){
 const app=express();
 app.use(createApiAdmission({...DEFAULT_LIMITS,write:config.writeLimit??DEFAULT_LIMITS.write}));
 app.use(previewReadOnlyGate);
 app.use(express.json({limit:"100kb",inflate:false}));
 app.use(path,makePickupRecoveryTriggerRouter({enabled:()=>config.enabled,secret:()=>config.secret,run:config.run}));
 app.use((_req,res)=>{res.status(404).json({success:false})});
 app.use(safeApiError);
 const server=app.listen(0,"127.0.0.1");
 try{await once(server,"listening");const address=server.address();if(!address||typeof address==="string")throw Error("No port");await fn("http://127.0.0.1:"+address.port+path);}
 finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
}
async function call(url:string,opts:{token?:string;method?:string;body?:unknown;origin?:string}={}){
 const r=await fetch(url,{method:opts.method??"POST",headers:{"content-type":"application/json",...(opts.token!==undefined?{authorization:"Bearer "+opts.token}:{}),...(opts.origin?{origin:opts.origin}:{})},...(opts.body===undefined?{}:{body:JSON.stringify(opts.body)})});
 return {status:r.status,body:await r.json(),cache:r.headers.get("cache-control")};
}
test("disabled or invalidly configured trigger never runs recovery",async()=>{
 assert.equal(pickupBackgroundRecoveryEnabled(),false);
 let runs=0;const run=async():Promise<Result>=>{runs++;return {status:"processed",recipients:0}};
 for(const config of [{enabled:false,secret},{enabled:true,secret:"too-short"}]){
  await exercise({...config,run},async url=>{assert.equal((await call(url,{token:secret})).status,404)});
 }
 assert.equal(runs,0);
});
test("only trusted empty POST can run; no user-supplied identity, browser origin, query or GET",async()=>{
 let runs=0;const run=async():Promise<Result>=>{runs++;return {status:"processed",recipients:2}};
 await exercise({enabled:true,secret,run},async url=>{
  for(const opts of [{},{token:"fb-fake"},{token:"ab".repeat(32)},{token:secret,origin:"https://fixture.invalid"}])assert.equal((await call(url,opts)).status,401);
  assert.equal((await call(url,{token:secret,method:"GET"})).status,404);
  assert.equal((await call(url+"?uid=other",{token:secret})).status,400);
  assert.equal((await call(url,{token:secret,body:{uid:"other"}})).status,400);
  assert.equal((await call(url,{token:secret,body:[]})).status,400);
  assert.equal(runs,0);
  const accepted=await call(url,{token:secret,body:{}});
  assert.equal(accepted.status,200);assert.equal(accepted.cache,"no-store");assert.deepEqual(accepted.body,{success:true,status:"processed",recipients:2});
  assert.equal(runs,1);
 });
});
test("Preview and existing admission still block a correctly authenticated trigger",async()=>{
 let runs=0;const run=async():Promise<Result>=>{runs++;return {status:"processed",recipients:0}};
 const prior=process.env.LOCALEATS_PREVIEW_READ_ONLY;
 try{process.env.LOCALEATS_PREVIEW_READ_ONLY="true";
  await exercise({enabled:true,secret,run},async url=>{assert.equal((await call(url,{token:secret})).status,503)});
 }finally{if(prior===undefined)delete process.env.LOCALEATS_PREVIEW_READ_ONLY;else process.env.LOCALEATS_PREVIEW_READ_ONLY=prior;}
 assert.equal(runs,0);
 await exercise({enabled:true,secret,run,writeLimit:1},async url=>{
  assert.equal((await call(url,{token:secret})).status,200);
  assert.equal((await call(url,{token:secret})).status,429);
 });
 assert.equal(runs,1);
});
test("dependency failure stays unconfirmed without leaking errors or credentials",async()=>{
 await exercise({enabled:true,secret,run:async()=>{throw Error("synthetic private token")}},async url=>{
  const response=await call(url,{token:secret});
  assert.equal(response.status,503);assert.equal(response.cache,"no-store");
  assert.doesNotMatch(JSON.stringify(response.body),/private token|fa{10}/);
 });
});
test("conditional synthetic scheduler makes zero idle HTTP requests then drains one committed Ready job",async()=>{
 let due=false,network=0,sends=0;const calls:string[]=[];
 const job={id:"job",attempts:1,lease_until:"2030-01-01T00:00:00Z",event_id:"event",order_id:"order",token:"synthetic-device"};
 const client={rpc:async(name:string,args:Record<string,unknown>)=>{
  calls.push(name);
  if(name==="pickup_due_push_recipients")return {data:due?["customer"]:[],error:null};
  if(name==="pickup_claim_push")return {data:due?job:null,error:null};
  if(name==="pickup_push_sendable")return {data:true,error:null};
  if(name==="pickup_finish_push"){assert.equal(args.p_sent,true);due=false;return {data:true,error:null}}
  throw Error("Unexpected RPC");
 }} as unknown as RpcClient;
 await exercise({enabled:true,secret,run:()=>drainScheduledPickupPush(client,async()=>{sends++})},async url=>{
  const tick=async()=>{if(!due)return;network++;const r=await call(url,{token:secret});assert.equal(r.status,200);};
  for(let i=0;i<20;i++)await tick();
  assert.equal(network,0);assert.equal(sends,0);
  due=true;await tick();await tick();
  assert.equal(network,1);assert.equal(sends,1);
  assert.deepEqual(calls,["pickup_due_push_recipients","pickup_claim_push","pickup_push_sendable","pickup_finish_push"]);
 });
});
test("production mount follows existing read-only and admission gates",()=>{
 const src=readFileSync(new URL("../../src/server.ts",import.meta.url),"utf8");
 const mount=src.indexOf('app.use("/api/v1/internal/pickup-recovery"');
 assert.ok(mount>src.indexOf("app.use(previewReadOnlyGate)"));
 assert.ok(mount>src.indexOf("app.use(createApiAdmission())"));
});
