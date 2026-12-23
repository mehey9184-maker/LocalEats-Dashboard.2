import { getApps } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { pickupRpc, type RpcClient } from "./pickupService.js";
import {publicShopPushContext,type ShopPushContext} from "./pushShopContext.js";
import {createProviderBudget,ProviderDeadlineError} from "../lib/providerDeadline.js";

export interface PushJob extends ShopPushContext {id:string;attempts:number;lease_until:string;event_id:string;order_id:string;token:string;}
export type PushSender = (job:PushJob)=>Promise<void>;
const sendFcm:PushSender=async job=>{
  await getMessaging().send({token:job.token,data:{type:"pickup_ready",event_id:job.event_id,order_id:job.order_id,...publicShopPushContext(job)},
    android:{ttl:600_000,priority:"high"},webpush:{headers:{TTL:"600",Urgency:"high"}}});
};
// Each send is lease/token-checked immediately before FCM; a timeout is
// ambiguous so leave that lease for normal recovery rather than marking sent.
async function deliverJob(client:RpcClient,uid:string,job:PushJob,budget:ReturnType<typeof createProviderBudget>,sender:PushSender):Promise<void>{
 if (!job || !job.id || !job.token || !Number.isInteger(job.attempts) || !job.lease_until) return;
 const args={p_uid:uid,p_job:job.id,p_attempt:job.attempts,p_lease:job.lease_until};
 const sendable=await budget.run(()=>pickupRpc(client,"pickup_push_sendable",{...args,p_token:job.token}));
 if(sendable!==true){
  await budget.run(()=>pickupRpc(client,"pickup_finish_push",{...args,p_sent:false,p_permanent:true}));return;
 }
 let sent=false,permanent=false;
 try{await budget.run(()=>sender(job));sent=true;}
 catch(error){
  if(error instanceof ProviderDeadlineError)return;
  const code=(error as {code?:string})?.code;
  permanent=code==="messaging/registration-token-not-registered"||code==="messaging/invalid-registration-token";
 }
 await budget.run(()=>pickupRpc(client,"pickup_finish_push",{...args,p_sent:sent,p_permanent:permanent}));
}

// Periodic recovery stays exactly one awaited attempt per relevant request.
export async function drainPickupPush(client:RpcClient,uid:string,sender?:PushSender):Promise<void>{
 if(!uid||(!sender&&!getApps().length))return;
 const budget=createProviderBudget(5000);
 try{
  const job=await budget.run(()=>pickupRpc(client,"pickup_claim_push",{p_uid:uid})) as PushJob|null;
  if(job)await deliverJob(client,uid,job,budget,sender??sendFcm);
 }catch{/* Durable inbox/outbox remain authoritative. */}finally{budget.close();}
}

// Only an explicit successful Ready command claims the exact order's active
// recipients at once, not on each ordinary polling read. One bounded database
// claim, up to five parallel device sends, one shared deadline.
export async function drainPickupReadyBatch(client:RpcClient,uid:string,orderId:string,sender?:PushSender):Promise<void>{
 if(!uid||!orderId||(!sender&&!getApps().length))return;
 const budget=createProviderBudget(5000);
 try{
  const rows=await budget.run(()=>pickupRpc(client,"pickup_claim_ready_push_batch",{p_uid:uid,p_order_id:orderId})) as unknown;
  if(!Array.isArray(rows)||rows.length>5)return;
  const jobs=rows.filter((job):job is PushJob=>job!==null&&typeof job==="object"&&job.order_id===orderId);
  await Promise.allSettled(jobs.map(job=>deliverJob(client,uid,job,budget,sender??sendFcm)));
 }catch{/* Never roll back a committed Ready. Recovery remains available. */}finally{budget.close();}
}

// Internal recovery candidate. The private trigger is default-off; the
// separate migration, trusted scheduler and activation gate require review.
// Reuse the recipient-scoped lease/token/Ready check and shared provider budget.
// Result counts eligible recipient slots, never device delivery.
export async function drainScheduledPickupPush(client:RpcClient,sender?:PushSender):
 Promise<{status:"processed"|"unavailable";recipients:number}>{
 if(!sender&&!getApps().length)return {status:"unavailable",recipients:0};
 const budget=createProviderBudget(5000);
 let recipients=0;
 try{
  const due=await budget.run(()=>pickupRpc(client,"pickup_due_push_recipients",{})) as unknown;
  if(!Array.isArray(due)||due.length>5||due.some(uid=>typeof uid!=="string"||!uid.trim()||uid.length>128)||new Set(due).size!==due.length)
   return {status:"unavailable",recipients:0};
  recipients=due.length;
  const results=await Promise.allSettled(due.map(async(uid:string)=>{
   const job=await budget.run(()=>pickupRpc(client,"pickup_claim_push",{p_uid:uid})) as PushJob|null;
   if(job)await deliverJob(client,uid,job,budget,sender??sendFcm);
  }));
  return {status:results.some(result=>result.status==="rejected")?"unavailable":"processed",recipients};
 }catch{return {status:"unavailable",recipients};}finally{budget.close();}
}
