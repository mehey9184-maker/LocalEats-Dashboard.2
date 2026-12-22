import test from "node:test";
import assert from "node:assert/strict";
import {drainPickupReadyBatch,drainPickupPush} from "./pickupPush.js";
import type {RpcClient} from "./pickupService.js";
const order="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const jobs=[1,2,3].map(i=>({id:"job"+i,attempts:1,lease_until:"2030-01-01T00:00:00Z",event_id:"event",order_id:order,token:"fixture-token-"+i}));
function fixture(rows:unknown=jobs, denied?:string){
 const calls:Array<{name:string,args:Record<string,unknown>}>=[]; const sent:string[]=[];
 const client={rpc:async(name:string,args:Record<string,unknown>)=>{calls.push({name,args});return {data:name==="pickup_claim_ready_push_batch"?rows:name==="pickup_claim_push"?jobs[0]:name==="pickup_push_sendable"?args.p_job!==denied:true,error:null};}} as unknown as RpcClient;
 return {client,calls,sent};
}
test("Ready claims exactly one bounded batch for current order; invalid device does not block the others",async()=>{
 const f=fixture();
 await drainPickupReadyBatch(f.client,"fixture-owner",order,async job=>{
  f.sent.push(job.id); if(job.id==="job1")throw {code:"messaging/registration-token-not-registered"};
 });
 assert.equal(f.calls.filter(c=>c.name==="pickup_claim_ready_push_batch").length,1);
 assert.deepEqual(f.calls[0].args,{p_uid:"fixture-owner",p_order_id:order});
 assert.deepEqual(f.sent.sort(),["job1","job2","job3"]);
 const done=f.calls.filter(c=>c.name==="pickup_finish_push");
 assert.equal(done.length,3);
 assert.equal(done.find(c=>c.args.p_job==="job1")?.args.p_permanent,true);
 assert.equal(done.filter(c=>c.args.p_sent===true).length,2);
});
test("fenced token recheck and exact order are required; non-ready periodic recovery remains one job",async()=>{
 const f=fixture([...jobs,{...jobs[0],id:"unrelated",order_id:"unrelated-order"}],"job2");
 await drainPickupReadyBatch(f.client,"fixture-owner",order,async job=>{f.sent.push(job.id);});
 assert.deepEqual(f.sent.sort(),["job1","job3"]);
 assert.ok(!f.calls.some(c=>c.args.p_job==="unrelated"));
 assert.equal(f.calls.find(c=>c.name==="pickup_finish_push"&&c.args.p_job==="job2")?.args.p_permanent,true);
 const single=fixture();
 await drainPickupPush(single.client,"fixture-customer",async job=>{single.sent.push(job.id);});
 assert.deepEqual(single.sent,["job1"]);
 assert.equal(single.calls.filter(c=>c.name==="pickup_claim_push").length,1);
});
