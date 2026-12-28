import React, {useMemo, useState, useSyncExternalStore} from "react";
import {motion, useReducedMotion} from "framer-motion";
import {Bell, ChevronDown, ClipboardList, Clock3, MoreHorizontal, RefreshCw, Search, ShieldCheck, X} from "lucide-react";
import {compactOrderMatchesSearch,compactCompletedEntries,compactVisibleRealOrders} from "../services/merchantOrderPresentation";
import {isNamedTestShop} from "../services/merchantPickupPresentation";
import type {Shop,Order} from "../types";
import {PreviewFakeOrderTrigger, type PreviewTestPickupOrder, type PreviewTestPickupAction} from "./PreviewFakeOrders";
import {OrdersStyleBoard, type OrderBoardStyle, type BoardEntry} from "./OrdersStyleBoard";
import {isMerchantPreviewSimulatorEnabled} from "../services/merchantPreviewSimulator";
import {pickupOrderingEnabled} from "../services/merchantPickupPolicy";

type ViewMode = "active" | "history";
type Stage = "all" | "pending" | "preparing" | "ready";
type SortMode = "priority" | "newest" | "oldest" | "highest";
type Entry = BoardEntry;

interface OrdersFocusedWorkspaceProps {
  fixedCompact?:boolean;
  onChooseOriginal?:()=>void;
  shop?:Shop|null;
  realOrders: Order[];
  fakeOrders: PreviewTestPickupOrder[];
  onDemoAction: PreviewTestPickupAction;
  incoming: boolean;
  onSimulate: () => void;
  onSimulateBatch: () => void;
  onClear: () => void;
  styleStorageKey: string;
  completedRealOrders: Order[];
  viewMode: ViewMode;
  onViewModeChange: (next: ViewMode) => void;
  renderRealOrder: (order: Order, index: number) => React.ReactNode;
  onRefresh: () => void;
  onExportCSV: (orders:Order[]) => void;
  canExport?: boolean;
  onExportJSON: () => void;
  soundAlerts: boolean;
  setSoundAlerts: (enabled: boolean) => void;
  kitchenMode: boolean;
  setKitchenMode: (enabled: boolean) => void;
  maxConcurrentOrders: number;
  setMaxConcurrentOrders: (count: number) => void;
  startDate: string;
  endDate: string;
  setStartDate: (value: string) => void;
  setEndDate: (value: string) => void;
}

function readBoardStyle(key:string):OrderBoardStyle{
  if(typeof window==="undefined")return "compact";
  try{return window.localStorage.getItem(key)==="expediter"?"expediter":"compact";}catch{return "compact";}
}
const priority: Record<string,number>={pending:0,accepted:1,preparing:1,ready:2,completed:3,cancelled:4};
const entryStatus=(entry:Entry)=>entry.order.status;
const dateValue=(entry:Entry)=>Date.parse(entry.order.created_at||"")||0;
const priceValue=(entry:Entry)=>Number(entry.order.total_price)||0;
const stageMatches=(stage:Stage,status:string)=>
  stage==="all" || (stage==="preparing"?status==="accepted"||status==="preparing":status===stage);

const compareEntries=(sort:SortMode)=>(a:Entry,b:Entry)=>{
  if(sort==="highest")return priceValue(b)-priceValue(a)||dateValue(b)-dateValue(a);
  if(sort==="oldest")return dateValue(a)-dateValue(b);
  if(sort==="newest")return dateValue(b)-dateValue(a);
  const pa=priority[entryStatus(a)]??9,pb=priority[entryStatus(b)]??9;
  // Preserve oldest pending/preparing first; newest Ready tickets first.
  if(pa===pb&&pa===2)return dateValue(b)-dateValue(a);
  return pa-pb||dateValue(a)-dateValue(b);
};

// The responsive choice changes presentation/export scope only. It does not authorize writes.
const watchSmallPhone=(listener:()=>void)=>{const media=window.matchMedia("(max-width: 767px)");media.addEventListener("change",listener);return()=>media.removeEventListener("change",listener);};
const smallPhone=()=>typeof window!=="undefined"&&window.matchMedia("(max-width: 767px)").matches;
export function OrdersFocusedWorkspace(props:OrdersFocusedWorkspaceProps){
  const {
    realOrders,fakeOrders,onDemoAction,incoming,onSimulate,onSimulateBatch,onClear,styleStorageKey,completedRealOrders,viewMode,onViewModeChange,
    renderRealOrder,onRefresh,onExportCSV,onExportJSON,
    soundAlerts,setSoundAlerts,kitchenMode,setKitchenMode,maxConcurrentOrders,setMaxConcurrentOrders,
    startDate,endDate,setStartDate,setEndDate
  }=props;
  const mobileCompact=useSyncExternalStore(watchSmallPhone,smallPhone,()=>false)&&props.fixedCompact===true;
  const [stage,setStage]=useState<Stage>("all");
  const [sort,setSort]=useState<SortMode>("priority");
  const [search,setSearch]=useState("");
  const [showSearch,setShowSearch]=useState(false);
  const reduceMotion=useReducedMotion();
  const segTransition=reduceMotion?{duration:0}:{type:"spring" as const,stiffness:420,damping:32};
  const isTestPreview=isMerchantPreviewSimulatorEnabled();
  const [styleChoice,setStyleChoice]=useState<{key:string;value:OrderBoardStyle}>(()=>({key:styleStorageKey,value:readBoardStyle(styleStorageKey)}));
  const boardStyle=props.fixedCompact?"compact":styleChoice.key===styleStorageKey?styleChoice.value:readBoardStyle(styleStorageKey);
  const chooseBoardStyle=(choice:OrderBoardStyle)=>{
    setStyleChoice({key:styleStorageKey,value:choice});
    // Only a harmless style enum is stored; no order, customer, payment or login data.
    if(typeof window!=="undefined")try{window.localStorage.setItem(styleStorageKey,choice);}catch{ /* Storage can be unavailable in private browsing. */ }
  };


  const activeFake=useMemo(()=>fakeOrders.filter(order=>viewMode==="active"
    ? order.status!=="completed"&&order.status!=="cancelled"
    : order.status==="completed"||order.status==="cancelled"),[fakeOrders,viewMode]);
  const stageCounts=useMemo(()=>{
    const statuses=[...realOrders.filter(order=>compactOrderMatchesSearch(order,search)).map(order=>order.status),...activeFake.filter(order=>compactOrderMatchesSearch(order,search)).map(order=>order.status)];
    return {
      all:statuses.length,
      pending:statuses.filter(status=>status==="pending").length,
      preparing:statuses.filter(status=>status==="preparing"||status==="accepted").length,
      ready:statuses.filter(status=>status==="ready").length,
    };
  },[realOrders,activeFake,search]);

  const filtered=useMemo(()=>{
    const entries:Entry[]=[
      ...realOrders.map(order=>({kind:"real" as const,order})),
      ...activeFake.map(order=>({kind:"fake" as const,order})),
    ];
    return entries.filter(entry=>{
      const order=entry.order;
      const matchesStage=viewMode==="history" || stageMatches(stage,entryStatus(entry));
      const matchesSearch=compactOrderMatchesSearch(order,search);
      return matchesStage && matchesSearch;
    }).sort(compareEntries(sort));
  },[realOrders,activeFake,viewMode,stage,search,sort]);
  // The fourth lane is separate from active stage counts, but follows the
  // same search and is visible/exportable only in the All view.
  const completedEntries=useMemo(()=>compactCompletedEntries<Entry>([
    ...completedRealOrders.map(order=>({kind:"real" as const,order})),
    ...fakeOrders.filter(order=>order.status==="completed")
      .map(order=>({kind:"fake" as const,order}))
  ],stage,viewMode,search).sort(compareEntries(sort)),[completedRealOrders,fakeOrders,stage,viewMode,search,sort]);
  const visibleCompletedEntries=mobileCompact?[]:completedEntries;
  const matchingRealOrders=compactVisibleRealOrders(filtered,visibleCompletedEntries);
  // Actual pagination belongs to OrdersStyleBoard; duplicate page calculations were dead.

  const enterView=(mode:ViewMode)=>{setStage("all");onViewModeChange(mode);setSort(mode==="active"?"priority":"newest");};
  const testArrival=()=>{setStage("all");onViewModeChange("active");onSimulate();};
  const testBatch=()=>{setStage("all");onViewModeChange("active");onSimulateBatch();};
  const realActive=realOrders.length;
  const fakeActive=activeFake.length;
  const commonFocus="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
  const toolsContent=(mobile:boolean)=><>
    {mobile&&<>
      <button type="button" className="lemo-tool-button" onClick={onRefresh}>Refresh saved orders</button>
      {props.onChooseOriginal&&<button type="button" className="lemo-tool-button" onClick={props.onChooseOriginal}>Layout: A · Original</button>}
      <label className="lemo-tool-row"><span>Sort orders</span><select value={sort} onChange={e=>setSort(e.target.value as SortMode)} aria-label="Sort orders" className="min-h-11 rounded-lg bg-surface-container-low px-2 text-xs font-semibold text-on-surface"><option value="priority">Priority</option><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="highest">Highest R</option></select></label>
      <PreviewFakeOrderTrigger incoming={incoming} count={fakeOrders.length} onSimulate={testArrival} onClear={onClear}/>
    </>}
                <p className="text-[10px] font-black uppercase tracking-wider text-on-surface-variant">Secondary tools</p>
                {isTestPreview&&<button type="button" onClick={testBatch} className="w-full rounded-lg text-left px-3 py-2 text-xs font-bold bg-amber-50 text-amber-900 hover:bg-amber-100 dark:bg-amber-950/20 dark:text-amber-100">Test busy queue · +24 FAKE orders</button>}
                <button type="button" disabled={!props.canExport} onClick={()=>onExportCSV(matchingRealOrders)} className="w-full rounded-lg text-left px-3 py-2 text-xs font-semibold hover:bg-surface-container-low">Spreadsheet · matching orders</button>
                <button type="button" disabled={!props.canExport} onClick={onExportJSON} className="w-full rounded-lg text-left px-3 py-2 text-xs font-semibold hover:bg-surface-container-low">Backup loaded orders</button>
                <label className="flex items-center justify-between gap-3 text-xs font-semibold p-2"><span>Sound alerts</span>
                  <input type="checkbox" checked={soundAlerts} onChange={e=>setSoundAlerts(e.target.checked)} className="accent-primary w-4 h-4"/>
                </label>
                <label className="flex items-center justify-between gap-3 text-xs font-semibold p-2"><span>Kitchen mode</span>
                  <input type="checkbox" checked={kitchenMode} onChange={e=>setKitchenMode(e.target.checked)} className="accent-primary w-4 h-4"/>
                </label>
                <label className="block text-xs font-semibold px-2">Legacy order limit (not pickup): {maxConcurrentOrders}
                  <input type="range" min="1" max="50" value={maxConcurrentOrders} onChange={e=>setMaxConcurrentOrders(Number(e.target.value))} className="w-full accent-primary mt-2"/>
                </label>

  </>;
  return (
    <main data-testid="orders-focused-workspace" className="space-y-3 md:space-y-4 pb-28 md:pb-10 min-w-0 max-w-full" data-mobile-compact={mobileCompact||undefined}>
      {mobileCompact&&<header data-mobile-compact-toolbar className="lemo-toolbar"><h1>{viewMode==="active"?"Orders":"History"}</h1><button type="button" className="lemo-control lemo-search" onClick={()=>setShowSearch(!showSearch)} aria-label={showSearch?"Close order search":"Search orders"} aria-expanded={showSearch}>{showSearch?<X size={18}/>:<Search size={18}/>}</button><button type="button" className="lemo-control" onClick={()=>enterView(viewMode==="active"?"history":"active")}>{viewMode==="active"?"History":"Orders"}</button><details className="lemo-tools"><summary className="lemo-control">Tools <ChevronDown size={13}/></summary><div className="lemo-tools-panel">{toolsContent(true)}</div></details></header>}
      {!mobileCompact&&<div className="rounded-[1.4rem] border border-outline-variant/10 bg-surface-container-lowest dark:bg-zinc-950 px-3 py-3 sm:px-5 sm:py-4 shadow-sm space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ClipboardList size={20} aria-hidden="true"/>
            </div>
            <div className="min-w-0">
              <h1 className="font-headline font-extrabold text-xl sm:text-2xl tracking-tight text-on-surface">Orders</h1>
              <p className="text-[11px] sm:text-xs text-on-surface-variant">Pickup-first kitchen queue</p>
              {isNamedTestShop(props.shop)&&<p className="text-xs font-bold text-amber-800 dark:text-amber-200">TEST SHOP · saved test orders, not food sales</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" onClick={onRefresh} aria-label="Refresh saved orders"
              className={`inline-flex min-h-10 items-center gap-1.5 px-3 rounded-xl border border-outline-variant/20 bg-surface-container-low text-xs font-semibold text-on-surface ${commonFocus}`}>
              <RefreshCw size={15} aria-hidden="true"/><span className="hidden sm:inline">Refresh</span>
            </button>
            <PreviewFakeOrderTrigger incoming={incoming} count={fakeOrders.length} onSimulate={testArrival} onClear={onClear}/>
          </div>
        </div>

        {!props.fixedCompact&&<div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Choose your Orders style" className="flex items-center gap-1 rounded-xl bg-surface-container-low p-1">
            <button type="button" aria-pressed={boardStyle==="expediter"} onClick={()=>chooseBoardStyle("expediter")}
              className={`relative z-10 min-h-9 px-3 rounded-lg text-xs font-bold transition-colors motion-reduce:transition-none ${boardStyle==="expediter"?"text-primary":"text-on-surface-variant hover:text-on-surface"}`}>
              {boardStyle==="expediter"&&<motion.span layoutId={reduceMotion?undefined:"le-merchant-style-pill"} transition={segTransition} aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-surface-container-lowest shadow-sm"/>}
              A · Expediter
            </button>
            <button type="button" aria-pressed={boardStyle==="compact"} onClick={()=>chooseBoardStyle("compact")}
              className={`relative z-10 min-h-9 px-3 rounded-lg text-xs font-bold transition-colors motion-reduce:transition-none ${boardStyle==="compact"?"text-primary":"text-on-surface-variant hover:text-on-surface"}`}>
              {boardStyle==="compact"&&<motion.span layoutId={reduceMotion?undefined:"le-merchant-style-pill"} transition={segTransition} aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-surface-container-lowest shadow-sm"/>}
              B · Compact
            </button>
          </div>
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-xl bg-surface-container-low p-1 gap-1">
            <button type="button" onClick={()=>enterView("active")} aria-pressed={viewMode==="active"}
              className={`relative z-10 min-h-9 rounded-lg px-3 text-xs font-bold transition-colors motion-reduce:transition-none ${viewMode==="active"?"text-primary":"text-on-surface-variant hover:text-on-surface"} ${commonFocus}`}>
              {viewMode==="active"&&<motion.span layoutId={reduceMotion?undefined:"le-merchant-view-pill"} transition={segTransition} aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-surface-container-lowest shadow-sm"/>}
              Current <span className="opacity-75 tabular-nums">{viewMode==="active"?realActive:""}</span>
            </button>
            <button type="button" onClick={()=>enterView("history")} aria-pressed={viewMode==="history"}
              className={`relative z-10 min-h-9 rounded-lg px-3 text-xs font-bold transition-colors motion-reduce:transition-none ${viewMode==="history"?"text-primary":"text-on-surface-variant hover:text-on-surface"} ${commonFocus}`}>
              {viewMode==="history"&&<motion.span layoutId={reduceMotion?undefined:"le-merchant-view-pill"} transition={segTransition} aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-surface-container-lowest shadow-sm"/>}
              History
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 items-center text-[11px]">
            {viewMode==="history"&&<span className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant font-bold tabular-nums">{matchingRealOrders.length} matching archived</span>}
            {fakeActive>0&&<span className="px-2.5 py-1 rounded-full border border-amber-300 bg-amber-100 text-amber-900 font-bold tabular-nums">{fakeActive} test</span>}
            <details className="relative group">
              <summary className={`list-none cursor-pointer min-h-9 inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/20 px-2.5 text-xs font-bold text-on-surface select-none ${commonFocus}`}>
                <MoreHorizontal size={16} aria-hidden="true"/> Tools <ChevronDown size={12} aria-hidden="true"/>
              </summary>
              <div className="absolute z-30 right-0 top-full mt-2 w-64 max-w-[80vw] bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-xl p-3 space-y-2">{toolsContent(false)}</div>
            </details>
          </div>
        </div>
      </div>}
      {mobileCompact&&isNamedTestShop(props.shop)&&<p className="text-xs font-bold text-amber-800 dark:text-amber-200">TEST SHOP · saved test orders, not food sales</p>}

      {isTestPreview ? (
        <details className="rounded-xl bg-amber-50/75 dark:bg-amber-950/15 border border-amber-200/60 px-3 py-2 text-xs text-amber-950 dark:text-amber-100">
          <summary className="cursor-pointer flex items-center gap-2 font-semibold">
            <ShieldCheck size={15} aria-hidden="true"/> Preview test only · real pickup actions disabled
            <ChevronDown size={13} aria-hidden="true" className="ml-auto"/>
          </summary>
          <p className="pt-2 text-[11px] leading-relaxed">Fake tickets simulate Accept, Ready, payment and collection only on this page. Actual pickup and payment changes require separately approved database activation.</p>
        </details>
      ) : !pickupOrderingEnabled() ? (
        mobileCompact?<div data-mobile-global-pause className="lemo-warning"><span role="status">Orders paused · View only</span><details><summary>Why? <ChevronDown size={13}/></summary><p>Ordering, payment and collection changes are disabled. Saved orders can be viewed.</p></details></div>:<p role="status" className="rounded-xl border border-outline-variant/15 bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant">Pickup order, payment and collection changes are currently disabled. Existing orders remain available for viewing.</p>
      ) : null}

      <div className="bg-surface-container-lowest dark:bg-zinc-950 border border-outline-variant/10 rounded-[1.4rem] p-3 sm:p-4 shadow-sm space-y-3 min-w-0">
        {!mobileCompact&&<div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-base sm:text-lg font-bold text-on-surface">{viewMode==="active"?"Kitchen queue":"Order history"}</h2>
            <p className="text-[11px] text-on-surface-variant">{viewMode==="active"?"Oldest new orders first · newest Ready first · SAST. All counts active orders.":isTestPreview?"Completed and cancelled orders, including labelled simulations":"Completed and cancelled orders"}</p>
          </div>
          <button type="button" onClick={()=>setShowSearch(!showSearch)}
            aria-pressed={showSearch} aria-label={showSearch?"Close order search":"Search orders"}
            className={`h-10 w-10 flex items-center justify-center rounded-xl bg-surface-container-low ${commonFocus}`}>
            {showSearch?<X size={17}/>:<Search size={17}/>}
          </button>
        </div>}
        {showSearch&&<div className="flex gap-2 items-center rounded-xl border border-outline-variant/25 bg-surface-container-lowest px-3 py-2">
          <Search size={16} aria-hidden="true" className="text-on-surface-variant shrink-0"/>
          <input autoFocus type="search" aria-label="Search order ID, customer or product"
            value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="Search orders…" className="min-w-0 flex-1 bg-transparent text-sm text-on-surface outline-none"/>
        </div>}
        <div className="flex items-center justify-between gap-2 min-w-0">
          {viewMode==="active"?<div role="group" aria-label="Queue status" className={mobileCompact?"lemo-filters":"flex min-w-0 overflow-x-auto gap-1.5 pb-1"}>
            {([{key:"all",label:"All"},{key:"pending",label:"New"},{key:"preparing",label:"Preparing"},{key:"ready",label:"Ready"}] as const).map(item=>(
              <button key={item.key} data-order-stage={item.key} type="button" aria-pressed={stage===item.key} aria-label={mobileCompact?`${item.label} ${stageCounts[item.key]}`:undefined}
                onClick={()=>{setStage(item.key);}}
                className={mobileCompact?"lemo-filter":"le-compact-target shrink-0 text-xs font-bold"}>
                {mobileCompact?<><span>{item.label}</span><b>{stageCounts[item.key]}</b></>:<span className={`le-compact-visual border ${stage===item.key?"bg-primary text-on-primary border-primary":"bg-surface-container-low text-on-surface-variant border-transparent"}`}>{item.label} <span className={`ml-1 tabular-nums ${stage===item.key?"opacity-80":"opacity-60"}`}>{stageCounts[item.key]}</span></span>}
              </button>
            ))}
          </div>:<div className="flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant">
            <Clock3 size={14} aria-hidden="true"/> Archived orders
          </div>}
          {!mobileCompact&&<select value={sort} onChange={e=>setSort(e.target.value as SortMode)}
            aria-label="Sort orders" className="shrink-0 max-w-[110px] sm:max-w-none rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold px-2 py-2 border border-outline-variant/10">
            <option value="priority">Priority</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="highest">Highest R</option>
          </select>}
        </div>
        {viewMode==="history"&&<div className="flex flex-wrap gap-2 text-xs text-on-surface-variant">
          <label>From <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} className="rounded-lg border border-outline-variant/20 px-2 py-1.5 bg-surface-container-lowest text-on-surface"/></label>
          <label>To <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} className="rounded-lg border border-outline-variant/20 px-2 py-1.5 bg-surface-container-lowest text-on-surface"/></label>
        </div>}

        <div aria-live="polite" className="sr-only">{filtered.length+visibleCompletedEntries.length} tickets match this filter, including browser samples if present. Display style: {boardStyle}.</div>
        <OrdersStyleBoard
          entries={filtered}
          completedEntries={visibleCompletedEntries}
          mobileCompact={mobileCompact}
          style={boardStyle}
          viewMode={viewMode}
          onDemoAction={onDemoAction}
          renderRealOrder={renderRealOrder}
          stageFilter={stage}
          ordersVerified={props.canExport===true}
          shop={props.shop}
        />
      </div>
      {isTestPreview&&<p className="text-center text-[11px] text-on-surface-variant px-3">
        <Bell size={12} aria-hidden="true" className="inline mr-1"/> Fake orders are browser-only training cards. No actual orders, payments or notifications are created.
      </p>}
    </main>
  );
}
