import React,{memo,useState,useSyncExternalStore} from "react";
import {Clock} from "lucide-react";
import {ticketDayLabel} from "../services/merchantPickupPresentation";
import {orderArrival} from "../services/orderArrival";

// All mounted active tickets share one local clock. Nothing reaches the network.
// Suspend ticking while hidden; immediately reconcile on returning to the tab.
const listeners=new Set<()=>void>();
let now=Date.now(),timer:ReturnType<typeof setInterval>|undefined;
function tick(){
 now=Date.now();
 for(const listener of listeners)listener();
}
function visibilityChanged(){
 if(timer!==undefined){clearInterval(timer);timer=undefined;}
 if(!document.hidden&&listeners.size){tick();timer=setInterval(tick,30_000);}
}
function subscribe(listener:()=>void){
 listeners.add(listener);
 if(listeners.size===1){
  document.addEventListener("visibilitychange",visibilityChanged);
  visibilityChanged();
 }
 return ()=>{
  listeners.delete(listener);
  if(!listeners.size){
   if(timer!==undefined){clearInterval(timer);timer=undefined;}
   document.removeEventListener("visibilitychange",visibilityChanged);
  }
 };
}
const snapshot=()=>now;
const noSubscribe=()=>()=>{};
export const OrderArrival=memo(function OrderArrival({createdAt,status,compactAge=false}:{createdAt:string|undefined;status:string;compactAge?:boolean}){
 const [mountedAt]=useState(()=>Date.now());
 const terminal=status==="completed"||status==="cancelled";
 const clock=useSyncExternalStore(terminal?noSubscribe:subscribe,snapshot,snapshot);
 const timestamp=terminal?mountedAt:clock;
 const details=orderArrival(createdAt,status,timestamp);
 const dayLabel=ticketDayLabel(createdAt,timestamp);
 return <div className="min-w-0 max-w-[6.5rem] text-right text-on-surface-variant text-[11px] font-semibold tabular-nums leading-4" data-testid="order-arrival">
  <span className={compactAge&&details?.elapsed?"sr-only":"flex items-start justify-end gap-1 [overflow-wrap:anywhere]"}><Clock size={12} className="shrink-0" aria-hidden="true"/>{details?<time dateTime={createdAt}>Arrived {dayLabel==="Today"?"today, ":""}{details.arrival} SAST</time>:"Time unavailable"}</span>
  {dayLabel==="Earlier"&&<span className="block text-amber-800 dark:text-amber-200">Earlier order</span>}
  {details?.elapsed&&<span className="block font-bold text-on-surface">{details.elapsed}</span>}
 </div>;
});
