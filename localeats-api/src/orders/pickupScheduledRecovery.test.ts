import {test} from "node:test";
import assert from "node:assert/strict";
import {drainScheduledPickupPush} from "./pickupPush.js";
import type {RpcClient} from "./pickupService.js";
const job={id:"job-a",attempts:2,lease_until:"2030-01-01T00:00:00Z",event_id:"event-a",order_id:"order-a",token:"fixture-token"};
function fixture(due:unknown=["customer-a"],sendable=true){
 const calls:{name:string;args:Record<string,unknown>}[]=[];
 const client={rpc:async(name:string,args:Record<string,unknown>)=>{
  calls.push({name,args});
  return {data:name==="pickup_due_push_recipients"?due:name==="pickup_claim_push"?job:name==="pickup_push_sendable"?sendable:true,error:null};
 }} as unknown as RpcClient;
 return {client,calls};
}
test("scheduled recovery with no due work performs exactly one bounded read",async()=>{
 const f=fixture([]);const result=await drainScheduledPickupPush(f.client,async()=>{assert.fail("No push allowed")});
 assert.deepEqual(result,{status:"processed",recipients:0});
 assert.deepEqual(f.calls.map(x=>x.name),["pickup_due_push_recipients"]);
});
test("scheduler recovers only due jobs using existing fenced claim and finish even without a customer request",async()=>{
 const f=fixture();let sends=0;
 assert.deepEqual(await drainScheduledPickupPush(f.client,async j=>{sends++;assert.equal(j.id,job.id)}),{status:"processed",recipients:1});
 assert.equal(sends,1);assert.deepEqual(f.calls.map(x=>x.name),["pickup_due_push_recipients","pickup_claim_push","pickup_push_sendable","pickup_finish_push"]);
 assert.equal(f.calls[1].args.p_uid,"customer-a");assert.equal(f.calls[3].args.p_sent,true);
});
test("oversized or duplicate due recipient result fails closed",async()=>{
 for(const due of [["a","a"],Array.from({length:6},(_,i)=>"c"+i),[null],{recipients:["a"]}]){
  const f=fixture(due);assert.equal((await drainScheduledPickupPush(f.client,async()=>{assert.fail("Unexpected send")})).status,"unavailable");
  assert.equal(f.calls.length,1);
 }
});
test("revoked or no longer Ready job never sends even if selected by a scheduler",async()=>{
 const f=fixture(["customer-a"],false);
 assert.equal((await drainScheduledPickupPush(f.client,async()=>{assert.fail("Unexpected send")})).status,"processed");
 assert.equal(f.calls.at(-1)?.args.p_permanent,true);
});
