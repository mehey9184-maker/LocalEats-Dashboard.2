import React,{useMemo,useState} from "react";
import {ChevronDown, ChevronUp, ShoppingBag} from "lucide-react";
import {motion,AnimatePresence,useReducedMotion} from "framer-motion";
import {isNamedTestShop,ticketItemSummary} from "../services/merchantPickupPresentation";
import type {Shop,Order} from "../types";
import {isPickupOrder,merchantOrderReference} from "../services/merchantPickupPolicy";
import {PickupOrderActions} from "./PickupOrderActions";
import {OrderArrival} from "./OrderArrival";
import {OrderCustomerNote} from "./OrderCustomerNote";
import {PreviewFakeOrderCard,type PreviewTestPickupOrder,type PreviewTestPickupAction} from "./PreviewFakeOrders";

export type OrderBoardStyle="expediter"|"compact";
export type BoardEntry={kind:"real";order:Order}|{kind:"fake";order:PreviewTestPickupOrder};
type Stage="pending"|"preparing"|"ready"|"fulfilled";
const LANES:{key:Stage;label:string;short:string;dot:string;bg:string}[]=[
 {key:"pending",label:"New orders",short:"New",dot:"bg-orange-500",bg:"bg-orange-50/50 dark:bg-orange-950/10"},
 {key:"preparing",label:"Preparing",short:"Preparing",dot:"bg-blue-500",bg:"bg-blue-50/40 dark:bg-blue-950/10"},
 {key:"ready",label:"Ready for handover",short:"Ready",dot:"bg-emerald-500",bg:"bg-emerald-50/40 dark:bg-emerald-950/10"},
 {key:"fulfilled",label:"Fulfilled today",short:"Fulfilled",dot:"bg-zinc-400",bg:"bg-slate-50 dark:bg-zinc-900/40"},
];
const stageFor=(entry:BoardEntry):Stage=>{
 const status=String(entry.order.status??"pending");
 if(status==="pending")return "pending";
 if(status==="accepted"||status==="preparing")return "preparing";
 if(status==="ready")return "ready";
 return "fulfilled";
};
const money=(v:unknown)=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v))?`R ${Number(v).toFixed(2)}`:"Amount unavailable";


function RealOrderTicket({order,style,index,renderRealOrder,shop,expanded,onToggleExpanded,mobileCompact}:{
 mobileCompact?:boolean;shop?:Shop|null;order:Order;style:OrderBoardStyle;index:number;renderRealOrder:(order:Order,index:number)=>React.ReactNode;expanded:boolean;onToggleExpanded:()=>void
}){
 const roomy=style==="expediter";
 const pickup=isPickupOrder(order);
 const testShop=isNamedTestShop(shop,order);
 return <article data-testid="styled-real-order" data-mobile-ticket={mobileCompact||undefined} data-ticket-expanded={expanded||undefined} className={
   `min-w-0 overflow-hidden bg-surface-container-lowest border border-outline-variant/30 shadow-sm ${roomy?"p-3.5 rounded-2xl space-y-2.5":"p-2.5 rounded-xl space-y-1.5"}`
 }>
   <div data-ticket-meta className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 min-w-0">
     <div className="min-w-0">
       <p className="font-mono text-[12px] font-bold text-slate-900 dark:text-zinc-100 break-all">#{pickup ? merchantOrderReference(order) : String(order.id).slice(-9).toUpperCase()}</p>
       {testShop&&<p className="text-[11px] font-bold text-amber-800 dark:text-amber-200">TEST SHOP · simulation</p>}
       {roomy&&<p className="text-[11px] font-semibold text-on-surface-variant mt-1">{pickup?"Counter pickup":"Existing order"}</p>}
     </div>
     {!expanded&&<OrderArrival createdAt={order.created_at} status={order.status} compactAge={mobileCompact}/>}
   </div>
   <div data-ticket-customer className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 min-w-0">
     <p className={`min-w-0 [overflow-wrap:anywhere] text-slate-900 dark:text-zinc-100 font-headline font-extrabold ${roomy?"text-[15px]":"text-sm"}`}>{order.customer_name||"Customer"}</p>
     <p className="font-bold tabular-nums text-right text-slate-900 dark:text-zinc-100 text-[14px] max-w-[7rem] [overflow-wrap:anywhere]">{money(order.total_price)}</p>
   </div>
   <p data-ticket-items className={`text-on-surface-variant font-semibold [overflow-wrap:anywhere] ${roomy?"text-xs":"text-[11px]"}`}>
     <ShoppingBag size={12} className="inline-block mr-1" aria-hidden="true"/>{ticketItemSummary(order)}
   </p>
   <OrderCustomerNote order={order} compact={!roomy}/>
   {pickup && !expanded ? <div data-ticket-status className={roomy?"rounded-xl bg-surface-container-low/50 p-2":"rounded-lg bg-surface-container-low/50 p-1.5"}>
     <PickupOrderActions order={order} compact={!roomy} testShop={testShop} mobileCompact={mobileCompact}/>
   </div>:!pickup && !expanded ? <span className="text-[11px] text-on-surface-variant">Existing order · view details</span> : null}
   {expanded&&<div className="border-t border-outline-variant/15 pt-3 min-w-0" onClick={e=>e.stopPropagation()}>
     {renderRealOrder(order,index)}
   </div>}
   <button data-ticket-details type="button" onClick={onToggleExpanded} aria-expanded={expanded}
     className="inline-flex items-center justify-between w-full gap-1 min-h-11 text-[13px] font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
     {expanded?"Hide details":mobileCompact?"Details":"View details"}{expanded?<ChevronUp size={13}/>:<ChevronDown size={13}/>}
   </button>
 </article>;
}

export function OrdersStyleBoard({entries,completedEntries=[],style,viewMode,onDemoAction,renderRealOrder,stageFilter,shop,ordersVerified=false,mobileCompact=false}:{
 mobileCompact?:boolean;shop?:Shop|null;entries:BoardEntry[];completedEntries?:BoardEntry[];style:OrderBoardStyle;
 viewMode:"active"|"history";onDemoAction:PreviewTestPickupAction;
 renderRealOrder:(order:Order,index:number)=>React.ReactNode;
 stageFilter:"all"|"pending"|"preparing"|"ready";ordersVerified?:boolean;
}){
 const reduced=useReducedMotion();
 // A ticket can move to another lane after a confirmed server transition.
 // Keep expansion by order ID in this same-account/shop board, not its lane.
 const [expandedIds,setExpandedIds]=useState<Set<string>>(()=>new Set());
 const toggleExpanded=(id:string)=>setExpandedIds(previous=>{
   const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next;
 });
 const visibilityKey=style+"|"+viewMode+"|"+stageFilter;
 const initialLanes:Record<Stage,number>={pending:6,preparing:6,ready:6,fulfilled:6};
 const [laneState,setLaneState]=useState<{key:string;counts:Record<Stage,number>}>(()=>({key:visibilityKey,counts:initialLanes}));
 const visibleByLane=laneState.key===visibilityKey?laneState.counts:initialLanes;
 const [historyState,setHistoryState]=useState<{key:string;count:number}>(()=>({key:visibilityKey,count:24}));
 const visibleHistory=historyState.key===visibilityKey?historyState.count:24;
 const roomy=style==="expediter";
 const compact=style==="compact";
 const allEntries=useMemo(()=>{
   // Only view-layer data: these are discriminated objects, never fed to API calls,
   // real counts, notifications or exports.
   if(viewMode==="history")return entries;
   const seen=new Set(entries.map(e=>`${e.kind}:${e.order.id}`));
   return [...entries,...completedEntries.filter(e=>!seen.has(`${e.kind}:${e.order.id}`))];
 },[entries,completedEntries,viewMode]);
 const counts=useMemo(()=>{
   const table={pending:{real:0,fake:0},preparing:{real:0,fake:0},ready:{real:0,fake:0},fulfilled:{real:0,fake:0}};
   for(const entry of allEntries){
     const stage=stageFor(entry);table[stage][entry.kind==="real"?"real":"fake"]++;
   }
   return table;
 },[allEntries]);

 const renderEntry=(entry:BoardEntry,index:number)=><motion.div key={`${entry.kind}:${entry.order.id}`} data-order-ticket={entry.order.id} layout={reduced?false:"position"} initial={reduced?false:{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,transition:{duration:reduced?0:0.18}}} transition={{layout:{duration:reduced?0:0.5,ease:[0.4,0,0.2,1]},opacity:{duration:reduced?0:0.18},y:{duration:reduced?0:0.22}}} className="min-w-0 relative">
  {entry.kind==="fake"?<PreviewFakeOrderCard order={entry.order} onDemoAction={onDemoAction} variant={style}/>:<RealOrderTicket order={entry.order} style={style} index={index} renderRealOrder={renderRealOrder} shop={shop} mobileCompact={mobileCompact} expanded={expandedIds.has(entry.order.id)} onToggleExpanded={()=>toggleExpanded(entry.order.id)}/>}
 </motion.div>;

 if(viewMode==="history"){
   const shown=allEntries.slice(0,visibleHistory);
   return <section data-testid="style-history-list" className="space-y-3">
     {allEntries.some(e=>e.kind==="fake")&&<p className="text-xs text-on-surface-variant">Test orders stay in this browser.</p>}
     <div className={`relative grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 min-w-0 ${roomy?"gap-4":"gap-2"}`}>
       <AnimatePresence initial={false} mode="popLayout">{shown.map(renderEntry)}</AnimatePresence>
     </div>
     {allEntries.length>shown.length&&<button
       type="button"
       onClick={()=>setHistoryState(state=>({key:visibilityKey,count:(state.key===visibilityKey?state.count:24)+24}))}
       className="min-h-11 w-full rounded-xl border border-outline-variant/20 bg-surface-container-lowest text-xs font-bold text-primary"
     >
       Show 24 more history orders · {allEntries.length-shown.length} remaining
     </button>}
   </section>;
 }

 const shownLanes=stageFilter==="all"?(mobileCompact?LANES.filter(l=>l.key!=="fulfilled"):LANES):LANES.filter(l=>l.key===stageFilter);
 return <section data-testid="dual-style-kanban" data-style={style} className="min-w-0 space-y-2">
   <div className={`grid min-w-0 items-start grid-cols-1 ${shownLanes.length===1?"":"md:grid-cols-2 2xl:grid-cols-4"} ${compact?"gap-2 lg:gap-3":"gap-3 lg:gap-4"}`}>
     {shownLanes.map(lane=>{
       const stageEntries=allEntries.filter(e=>stageFor(e)===lane.key);
       const limited=stageEntries.slice(0,visibleByLane[lane.key]);
       // All means every populated stage on mobile, too. Keep desktop columns intact.
       // An explicit stage filter still shows its empty state. When truly empty, show New.
       const hideEmptyOnMobile=stageFilter==="all"&&stageEntries.length===0&&
         (allEntries.length>0||lane.key!=="pending");
       return <section key={lane.key} data-testid={`lane-${lane.key}`}
         className={`min-w-0 flex flex-col overflow-hidden border border-outline-variant/15 ${roomy?`rounded-2xl p-3 bg-surface-container-low/80 dark:bg-zinc-900/60`:`rounded-xl p-2 bg-surface-container-low/70 dark:bg-zinc-900/50`} ${hideEmptyOnMobile?"hidden md:flex":"flex"}`}>
         <header className={`sticky top-0 z-10 flex items-center justify-between gap-2 min-w-0 ${roomy?"pb-3 px-1":"pb-2 px-0.5"}`}>
           <div className="flex min-w-0 gap-2 items-center">
             <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${lane.dot}`}/>
             <h3 className={`min-w-0 [overflow-wrap:anywhere] font-bold text-on-surface ${roomy?"text-xs":"text-[11px]"}`}>{lane.label}</h3>
           </div>
           <span className="shrink-0 rounded-full bg-surface-container-lowest dark:bg-zinc-800 border border-outline-variant/10 px-2 py-1 text-[10px] font-bold tabular-nums text-on-surface" aria-label={`${counts[lane.key].real} ${isNamedTestShop(shop)?"saved test shop":"saved"} orders and ${counts[lane.key].fake} browser samples`}>
             {counts[lane.key].real} {isNamedTestShop(shop)?"test":"orders"}{counts[lane.key].fake>0?` · ${counts[lane.key].fake} sample`:""}
           </span>
         </header>
         <div className={`relative min-w-0 flex flex-col ${roomy?"gap-3":"gap-2"}`}>
           {limited.length===0?<p className={`rounded-xl border border-dashed border-outline-variant/20 text-center text-xs text-on-surface-variant ${roomy?"p-8":"p-5"}`}>
             {!ordersVerified?"Order status unavailable":lane.key==="pending"?"No new orders":lane.key==="preparing"?"Nothing preparing":lane.key==="ready"?"Nothing ready":"No fulfilled orders"}
           </p>:<AnimatePresence initial={false} mode="popLayout">{limited.map(renderEntry)}</AnimatePresence>}
         </div>
         {stageEntries.length>limited.length&&<button type="button" onClick={()=>setLaneState(state=>{const previous=state.key===visibilityKey?state.counts:initialLanes;return {key:visibilityKey,counts:{...previous,[lane.key]:previous[lane.key]+6}};})}
           className="min-h-10 mt-3 rounded-lg bg-surface-container-lowest dark:bg-zinc-800 text-xs font-bold text-primary border border-outline-variant/15">
           Show 6 more · {stageEntries.length-limited.length} remaining
         </button>}
       </section>;
     })}
   </div>
   {allEntries.some(e=>e.kind==="fake")&&<p className="text-[11px] text-on-surface-variant px-1">TEST ONLY tickets have dashed amber borders. Style changes do not change an order, payment or notification.</p>}
 </section>;
}
