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
test("public mode needs both the write switch and at least one configured real vendor",()=>{
 assert.equal(launchReadiness(true,false,false,true).status,"blocked");
 assert.equal(launchReadiness(true,true,false,false).status,"blocked");
 assert.equal(launchReadiness(false,true,false,true).status,"blocked");
 const report=launchReadiness(true,true,false,true);
 assert.equal(report.status,"candidate");
 assert.equal(report.public_pickup_configured,true);
 assert.equal(report.controlled_pickup_configured,false);
});
