import {useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {Check,RefreshCw} from "lucide-react";
import {AnimatePresence,motion} from "framer-motion";
import {MerchantUpdateNotice,MerchantUpdateProgress} from "../src/components/MerchantUpdateProgress";
import {merchantUpdateBlockReason} from "../src/utils/merchantUpdateGuard";
import {version} from "../package.json";
import releaseHistory from "../release-history.json";
import type {MerchantUpdateProgress as Progress} from "../src/utils/appUpdate";
import "../src/index.css";

// This is the unchanged inline notice from Merchant main 91378a77... rendered
// with synthetic state. Only handler names are fixture-local; no service worker.
export function BeforeNotice({updateReason,kitchenMode,handleMerchantUpdate,dismissMerchantUpdate,updateBuild}:{updateReason:string|null;kitchenMode:boolean;handleMerchantUpdate:()=>void;dismissMerchantUpdate:()=>void;updateBuild:string|null}){
 const updateBusy=false,cn=(...classes:string[])=>classes.join(" ");
 return (
<AnimatePresence>
        {updateBuild && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 150, scale: 0.8 }}
            drag="x"
            dragConstraints={{ left: -50, right: 150 }}
            dragElastic={0.15}
            onDragEnd={(event, info) => {
              if (Math.abs(info.offset.x) > 50) {
                dismissMerchantUpdate();

              }
            }}
            title="A new LocalEats version is available"
            className={cn(
              "fixed z-[60] cursor-grab active:cursor-grabbing select-none flex items-center gap-1.5 bg-[#FF5400] text-white pl-5 pr-3 py-3 rounded-full shadow-2xl shadow-orange-500/60 border-2 border-white/20 transition-all font-body active:scale-95 hover:scale-102",
              kitchenMode ? "bottom-8 left-6" : "bottom-24 md:bottom-8 left-6"
            )}
          >
            <button
              type="button"
              onClick={() => void handleMerchantUpdate()}
              disabled={updateBusy||!!updateReason}
              title={updateReason??"Check and reopen the new dashboard"}
              className="flex items-center gap-3 text-left cursor-pointer disabled:opacity-80"
            >
              <div className="relative shrink-0">
                <RefreshCw size={18} className="text-white" />
                <span className="absolute -top-1 -right-1 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                </span>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest opacity-80 leading-none mb-0.5">
                  Update available
                </p>
                <p className="text-xs font-black leading-none">
                  {updateReason?"Finish current work":"Update when ready"}
                </p>
                {updateReason&&<p className="mt-1 max-w-[180px] text-[10px] leading-tight">{updateReason}</p>}
              </div>
            </button>

            <div className="h-4 w-[1px] bg-white/25 mx-1 shrink-0" />

            <button
              onClick={() => {
                dismissMerchantUpdate();

              }}
              className="p-1 hover:bg-white/10 rounded-full transition-colors shrink-0 cursor-pointer"
              title="Dismiss update notice"
            >
              <Check size={14} className="text-white" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
 );
}
export function BeforeProgress({progress,phase}:{progress:Progress|null;phase:"checking"|"reopening"}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>dialog?.close();},[]);
 return <dialog ref={ref} onCancel={event=>event.preventDefault()} aria-labelledby="merchant-update-title"
  className="m-auto w-[calc(100%-2rem)] max-w-sm p-6 rounded-3xl bg-white text-slate-900 dark:bg-slate-950 dark:text-white backdrop:bg-black/50 border border-slate-200 dark:border-slate-700">
  <p className="text-orange-600 font-black text-xl">LocalEats</p>
  <h2 id="merchant-update-title" className="mt-3 font-black text-lg">{phase==="checking"?"Checking update":"Opening verified version"}</h2>
  <p role="status" className="mt-2 text-sm">{phase==="checking"?(progress?`Checking static app files ${progress.checked}/${progress.total}`:"Checking available static files…"):"Verifying the controlling dashboard build…"}</p>
  {progress&&phase==="checking"&&<progress aria-label="Static app file verification" className="w-full mt-4" max={progress.total} value={progress.checked}/>}
  <p className="mt-4 text-xs text-slate-500 dark:text-slate-300">This update does not change your shop or orders.</p>
 </dialog>;
}

type Scenario="orders"|"safe"|"timeout"|"offline"|"recovering"|"kitchen";
export function Workshop(){
 const before=window.location.pathname.includes("/before/");
 const [scenario,setScenario]=useState<Scenario>("orders");
 const [notice,setNotice]=useState(true),[open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [phase,setPhase]=useState<"checking"|"reopening">("checking");
 const [progress,setProgress]=useState<Progress|null>(null),[error,setError]=useState<string|null>(null),[complete,setComplete]=useState(false);
 const timers=useRef<number[]>([]);
 useEffect(()=>()=>timers.current.forEach(clearTimeout),[]);
 const reason=merchantUpdateBlockReason({activeTab:scenario==="orders"?"orders":"dashboard",critical:false,editing:false,recovering:scenario==="recovering",kitchenMode:scenario==="kitchen",offline:scenario==="offline"});
 const setTestScenario=(next:Scenario)=>{timers.current.forEach(clearTimeout);timers.current=[];setScenario(next);setNotice(true);setOpen(false);setBusy(false);setProgress(null);setError(null);setComplete(false);setPhase("checking");};
 const later=(callback:()=>void,ms:number)=>timers.current.push(window.setTimeout(callback,ms));
 const install=()=>{
  if(reason||busy)return;
  setOpen(true);setBusy(true);setError(null);setPhase("checking");setProgress(null);
  // Fictional file-verification callbacks only; no worker/cache/API/network requests.
  later(()=>setProgress({checked:1,total:4}),800);
  later(()=>setProgress({checked:2,total:4}),1800);
  if(scenario==="timeout"){
   later(()=>{setError("Update check timed out. Keep this page and try later.");setBusy(false);},2800);
   return;
  }
  later(()=>setProgress({checked:3,total:4}),2800);
  later(()=>setProgress({checked:4,total:4}),3800);
  later(()=>setPhase("reopening"),4800);
  later(()=>{setBusy(false);setComplete(true);setNotice(false);if(before)setOpen(false);},5800);
 };
 return <div className="min-h-screen bg-surface text-on-surface font-body">
  <header className="border-b border-outline-variant/20 bg-surface-container-lowest px-4 py-3 flex flex-wrap items-center justify-between gap-2">
   <span className="text-lg font-black">Local<span className="text-orange-600">Eats</span></span>
   <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">ISOLATED QA · {before?"Before 1.0.7":"After 1.0.8 candidate"}</span>
  </header>
  <div className="mx-auto max-w-5xl p-4 space-y-4">
   <section className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-amber-950 space-y-2">
    <h1 className="font-bold">Update dialog comparison · fictional dashboard</h1>
    <p className="text-xs">No actual installation, account, order, payment, worker or network mutation. Checked-file counts and outcome are simulated for this preview.</p>
    <nav className="flex flex-wrap gap-2"><a className="min-h-11 px-4 rounded-lg bg-white border border-amber-300 inline-flex items-center text-sm font-bold" href="../before/">Before</a><a className="min-h-11 px-4 rounded-lg bg-[#c2410c] text-white inline-flex items-center text-sm font-bold" href="../after/">After</a></nav>
    <label className="text-xs font-bold block">Test situation <select aria-label="Test situation" value={scenario} onChange={e=>setTestScenario(e.target.value as Scenario)} className="ml-2 min-h-11 max-w-full px-2 rounded-lg bg-white border border-amber-300">
      <option value="orders">Orders · update blocked</option><option value="safe">Overview · safe to update</option><option value="timeout">Overview · timeout / retry</option><option value="offline">Offline · update blocked</option><option value="recovering">Pending pickup recovery</option><option value="kitchen">Kitchen mode</option>
    </select></label>
   </section>
   <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-black">{scenario==="orders"?"Orders":"Overview"}</h2><span className="text-xs text-on-surface-variant">Sample screen · not connected</span></div>
   <section className="rounded-2xl border border-outline-variant/20 p-4 bg-surface-container-lowest space-y-3">
    <h3 className="font-bold text-sm">{scenario==="orders"?"Kitchen queue":"Dashboard overview"}</h3>
    <div className="grid gap-3 sm:grid-cols-2">{[1,2,3,4].map(n=><article key={n} className="rounded-xl border border-outline-variant/20 p-3"><p className="text-xs text-on-surface-variant">Fictional pickup #{n}</p><p className="font-bold mt-1">{n} × QA Kota</p><p className="text-xs mt-1">Sample only · no order saved</p></article>)}</div>
   </section>
  </div>
  {before?<BeforeNotice updateReason={reason} kitchenMode={scenario==="kitchen"} updateBuild={notice?"fixture-build":null} handleMerchantUpdate={install} dismissMerchantUpdate={()=>setNotice(false)}/>:
   notice&&<MerchantUpdateNotice kitchenMode={scenario==="kitchen"} onOpen={()=>{setOpen(true);setError(null);}} onDismiss={()=>setNotice(false)}/>}
  {before&&busy&&<BeforeProgress progress={progress} phase={phase}/>}
  {before&&!busy&&error&&<p role="alert" className="fixed bottom-20 right-4 rounded-xl bg-white text-slate-900 p-3 shadow-lg">{error}</p>}
  {!before&&open&&<MerchantUpdateProgress progress={progress} phase={phase} busy={busy} reason={reason} error={error} available={notice} onUpdate={install} onClose={()=>{setOpen(false);setError(null);setComplete(false);}} installedRelease={complete?{version,notes:releaseHistory.releases.find(release=>release.version===version)?.notes??[]}:null}/>}
 </div>;
}
createRoot(document.getElementById("root")!).render(<Workshop/>);
