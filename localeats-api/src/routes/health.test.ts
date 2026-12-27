import test from "node:test";
import assert from "node:assert/strict";
import {launchReadiness} from "./health.js";

test("Firebase Admin missing must not be represented as launch-ready",()=>{
 const result=launchReadiness(false,true,true);
 assert.equal(result.status,"blocked");
 assert.equal(result.firebase_admin_ready,false);
 assert.equal(result.controlled_pickup_configured,true);
 assert.equal(result.human_acceptance_required,true);
});
test("pickup flags off or no test allowlist never pass launch-readiness",()=>{
 for(const flags of [[false,false],[false,true],[true,false]]){
  const result=launchReadiness(true,flags[0],flags[1]);
  assert.equal(result.status,"blocked");
  assert.equal(result.controlled_pickup_configured,false);
 }
});
test("fully configured backend reports only candidate, not a successful real-world launch",()=>{
 const result=launchReadiness(true,true,true);
 assert.equal(result.status,"candidate");
 assert.equal(result.human_acceptance_required,true);
 assert.equal("fcm_token" in result,false);
 assert.equal("private_key" in result,false);
});

test("launch readiness validates the selected vendor scope without exposing identities",async()=>{
 const express=(await import("express")).default;
 const {once}=await import("node:events");
 const router=(await import("./health.js")).default;
 const config={PICKUP_WRITES_ENABLED:"true",PICKUP_TEST_CUSTOMER_UID:"legacy-fixture",PICKUP_VENDOR_PILOT_ENABLED:"true",PICKUP_VENDOR_PILOT_SHOP_ID:"fictional-vendor",PICKUP_VENDOR_PILOT_CUSTOMER_UID:"pilot-fixture"};
 const prior=Object.fromEntries(Object.keys(config).map(key=>[key,process.env[key]]));
 const app=express();app.use("/health",router);const server=app.listen(0,"127.0.0.1");
 try{
  await once(server,"listening");const location=server.address();if(!location||typeof location==="string")throw Error("Fixture port unavailable");
  const url="http://127.0.0.1:"+location.port+"/health/launch-readiness";
  for(const [key,value] of Object.entries(config))process.env[key]=value;
  const configured=await fetch(url);const result=await configured.json();
  assert.equal(result.controlled_pickup_configured,true);
  assert.equal(result.human_acceptance_required,true);
  assert.doesNotMatch(JSON.stringify(result),/fictional-vendor|pilot-fixture|legacy-fixture/);
  delete process.env.PICKUP_VENDOR_PILOT_CUSTOMER_UID;
  assert.equal((await (await fetch(url)).json()).controlled_pickup_configured,false);
 }finally{
  for(const [key,value] of Object.entries(prior)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));
 }
});
