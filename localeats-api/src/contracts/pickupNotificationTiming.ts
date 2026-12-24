/**
 * Isolated rehearsal policy: produces candidate intents from fresh, authoritative
 * pickup facts. This is deliberately NOT registered in a route, scheduler or worker.
 * Persist intents with unique keys in the SAME transaction as a fresh state/revision
 * recheck before executing. View/ack/snooze/rating facts must come from the appropriate
 * trusted account; never accept this object directly from an HTTP request.
 */
const MINUTE=60_000;
export const PICKUP_TIMING={merchantReminder:2*MINUTE,expirePending:5*MINUTE,collectionReminder:10*MINUTE,rating:15*MINUTE,ratingLater:60*MINUTE} as const;
export type TimingKind="order_sent_merchant"|"order_sent_customer"|"unaccepted_reminder"|"expire_pending"|"accepted_customer"|"eta_delayed"|"ready_customer"|"collection_reminder"|"customer_arrived"|"collected_customer"|"rating_prompt";
export interface PickupTimingSnapshot {
 orderId:string; customerId:string; merchantShopId:string;
 deliveryType:string; verified:boolean; revision:number; minimumRevision:number;
 status:"pending"|"preparing"|"ready_for_pickup"|"collected"|"cancelled";
 sentAt:number; acceptedAt?:number; etaAt?:number; readyAt?:number; collectedAt?:number;
 merchantViewedAt?:number; readyAcknowledgedAt?:number;
 etaDelay?:{id:string;observedAt:number;previousEtaAt:number;newEtaAt:number;material:boolean};
 collectionDelay?:{id:string;requestedAt:number;dueAt:number};
 arrival?:{id:string;at:number;actorCustomerId:string};
 rating?:{status:"skipped"|"submitted"}|{status:"later";id:string;availableAt:number};
}
export interface TimingReceipt {orderId:string;customerId:string;merchantShopId:string;kind:string;id:string}
export interface TimingIntent extends TimingReceipt {
 key:string; recipient:"merchant"|"customer"|"system"; expectedRevision:number; expectedStatus:PickupTimingSnapshot["status"]; etaAt?:number;
}
const timestamp=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
const past=(value:unknown,after:number,now:number):value is number=>timestamp(value)&&value>=after&&value<=now;
const validId=(id:unknown):id is string=>typeof id==="string"&&id.length>0&&id.length<=200;
export function evaluatePickupTiming(s:PickupTimingSnapshot,now:number,receipts:readonly TimingReceipt[]=[]):TimingIntent[]{
 const intents:TimingIntent[]=[];
 if(s.verified!==true||s.deliveryType!=="collection"||!validId(s.orderId)||!validId(s.customerId)||!validId(s.merchantShopId)||
    !timestamp(now)||!past(s.sentAt,0,now)||!timestamp(s.revision)||!timestamp(s.minimumRevision)||s.revision<s.minimumRevision||
    s.status==="cancelled")return intents;
 // Stable keys are scoped to one order and its owner/shop; revision is a
 // transaction guard, NOT part of identity (payment/other revisions cannot replay a notice).
 const emit=(kind:TimingKind,id:string,recipient:TimingIntent["recipient"],etaAt?:number)=>{
   if(receipts.some(r=>r.orderId===s.orderId&&r.customerId===s.customerId&&r.merchantShopId===s.merchantShopId&&r.kind===kind&&r.id===id))return;
   intents.push({kind,id,recipient,orderId:s.orderId,customerId:s.customerId,merchantShopId:s.merchantShopId,
     key:JSON.stringify([s.orderId,s.customerId,s.merchantShopId,kind,id]),expectedRevision:s.revision,expectedStatus:s.status,
     ...(etaAt===undefined?{}:{etaAt})});
 };
 if(s.status==="pending"){
   // An overdue order is not sent a stale "new" or reminder alert.
   if(now-s.sentAt>=PICKUP_TIMING.expirePending){emit("expire_pending","sent","system");return intents;}
   emit("order_sent_merchant","sent","merchant");
   emit("order_sent_customer","sent","customer");
   if(now-s.sentAt>=PICKUP_TIMING.merchantReminder)emit("unaccepted_reminder","sent","merchant");
   return intents;
 }
 if(!past(s.acceptedAt,s.sentAt,now))return intents;
 if(s.status==="preparing"){
   emit("accepted_customer","accepted","customer",timestamp(s.etaAt)&&s.etaAt>=s.acceptedAt?s.etaAt:undefined);
   const d=s.etaDelay;
   if(d&&validId(d.id)&&d.material===true&&past(d.observedAt,s.acceptedAt,now)&&timestamp(d.previousEtaAt)&&timestamp(d.newEtaAt)&&
     d.previousEtaAt>=s.acceptedAt&&d.newEtaAt>d.previousEtaAt&&d.newEtaAt===s.etaAt)emit("eta_delayed",d.id,"customer",d.newEtaAt);
   return intents;
 }
 if(!past(s.readyAt,s.acceptedAt,now))return intents;
 if(s.status==="ready_for_pickup"){
   const acknowledged=past(s.readyAcknowledgedAt,s.readyAt,now);
   const delay=s.collectionDelay;
   const validDelay=!!delay&&validId(delay.id)&&past(delay.requestedAt,s.readyAt,now)&&timestamp(delay.dueAt)&&
       delay.dueAt>=delay.requestedAt+PICKUP_TIMING.collectionReminder;
   // An explicit Later action may follow acknowledgment; only a newer request
   // reopens one reminder episode. It does not change order or payment state.
   const later=validDelay&&(!acknowledged||delay!.requestedAt>s.readyAcknowledgedAt!);
   if(!acknowledged&&!later)emit("ready_customer","ready","customer");
   if(later){if(now>=delay!.dueAt)emit("collection_reminder",delay!.id,"customer");}
   else if(!acknowledged&&now>=s.readyAt+PICKUP_TIMING.collectionReminder)emit("collection_reminder","ready","customer");
   const arrival=s.arrival;
   if(arrival&&validId(arrival.id)&&arrival.actorCustomerId===s.customerId&&past(arrival.at,s.readyAt,now))emit("customer_arrived",arrival.id,"merchant");
   return intents;
 }
 if(s.status!=="collected"||!past(s.collectedAt,s.readyAt,now))return intents;
 emit("collected_customer","collected","customer"); // not a mutation; server already confirmed collection
 if(s.rating?.status==="skipped"||s.rating?.status==="submitted")return intents;
 if(s.rating?.status==="later"){
   if(validId(s.rating.id)&&timestamp(s.rating.availableAt)&&s.rating.availableAt>=s.collectedAt+PICKUP_TIMING.rating&&now>=s.rating.availableAt)emit("rating_prompt",s.rating.id,"customer");
 }else if(now>=s.collectedAt+PICKUP_TIMING.rating)emit("rating_prompt","collected","customer");
 return intents;
}
