import {useEffect,useId,useRef} from "react";
import {Check,RefreshCw,X} from "lucide-react";
import {motion,useReducedMotion} from "framer-motion";
import type {MerchantUpdateProgress as Progress} from "../utils/appUpdate";
import {merchantCheckedPercentage} from "../utils/merchantUpdatePresentation";

export function MerchantUpdateNotice({kitchenMode,onOpen,onDismiss}:{kitchenMode:boolean;onOpen:()=>void;onDismiss:()=>void}){
 return <aside className={`fixed z-[60] left-4 flex items-center gap-1 rounded-full bg-[#FF5400] text-white shadow-lg border border-white/20 pl-3 pr-1 ${kitchenMode?"bottom-8":"bottom-24 md:bottom-8"}`} aria-label="Dashboard update">
  <button type="button" aria-haspopup="dialog" onClick={onOpen} className="min-h-11 flex items-center gap-2 text-xs font-bold rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
   <RefreshCw size={15} aria-hidden="true"/> Update available
  </button>
  <button type="button" aria-label="Dismiss update notice" title="Dismiss this update notice" onClick={onDismiss} className="h-11 w-9 grid place-items-center rounded-full hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={16} aria-hidden="true"/></button>
 </aside>;
}

type InstalledRelease={version:string;notes:string[]};
type Props={progress:Progress|null;phase:"checking"|"reopening";busy:boolean;reason:string|null;error:string|null;available:boolean;onUpdate:()=>void;onClose:()=>void;installedRelease?:InstalledRelease|null};

export function MerchantUpdateProgress({progress,phase,busy,reason,error,available,onUpdate,onClose,installedRelease}:Props){
 const ref=useRef<HTMLDialogElement>(null),titleId=useId(),descriptionId=useId();
 const reduced=useReducedMotion();
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>dialog?.close();},[]);
 const close=()=>{if(!busy){ref.current?.close();onClose();}};
 const percentage=merchantCheckedPercentage(progress);
 const complete=!!installedRelease;
 const state=complete?"complete":busy?phase:error?"error":reason?"blocked":"ready";
 const title=complete?"Update complete":busy?(phase==="checking"?"Checking update":"Opening the new dashboard"):error?"Update not completed":"Dashboard update available";
 const description=complete?`You’re now using LocalEats Merchant version ${installedRelease.version}.`:
  busy?(phase==="checking"?(percentage!==null?"Checking static app files.":"Waiting for file verification to start…"):"Waiting for the dashboard to confirm the new build…"):
  error?error:"The dashboard will check the new app files before reopening. Your shop and orders stay unchanged.";
 return <dialog ref={ref} onCancel={event=>{event.preventDefault();close();}} aria-labelledby={titleId} aria-describedby={descriptionId}
  className="m-auto w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto p-5 sm:p-7 rounded-3xl bg-white text-slate-900 dark:bg-slate-950 dark:text-white backdrop:bg-black/50 border border-slate-200 dark:border-slate-700 shadow-2xl">
  <div className="flex items-center justify-between gap-3">
   <p className="text-orange-600 dark:text-orange-400 font-black text-xl">LocalEats</p>
   {!busy&&<button type="button" aria-label="Close update dialog" onClick={close} className="min-w-11 min-h-11 grid place-items-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-600"><X size={20} aria-hidden="true"/></button>}
  </div>
  <motion.div key={state} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:0.18}}>
   {complete&&<div className="mt-3 size-12 rounded-full grid place-items-center bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Check size={26} aria-hidden="true"/></div>}
   <h2 id={titleId} className="mt-3 font-black text-xl sm:text-2xl">{title}</h2>
   <p id={descriptionId} role={busy?"status":error?"alert":undefined} className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{description}</p>
  </motion.div>
  {busy&&phase==="checking"&&percentage!==null&&progress&&<div className="mt-5 space-y-2">
   <div className="flex flex-wrap justify-between gap-1 text-sm font-semibold"><span>{progress.checked} of {progress.total} app files checked</span><span className="tabular-nums">{percentage}%</span></div>
   <progress aria-label="Static app file verification" className="w-full h-3 rounded-full overflow-hidden accent-orange-600" max={progress.total} value={progress.checked}/>
   <p className="text-xs text-slate-600 dark:text-slate-300">This percentage measures checked files, not installation completion.</p>
  </div>}
  {busy&&<p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">Keep this page open. The dashboard will reopen only after verification and a final safety check.</p>}
  {!busy&&!complete&&reason&&<p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">{reason}</p>}
  {!busy&&!complete&&!available&&<p className="mt-3 text-sm text-slate-600 dark:text-slate-300">No verified update is currently available. Close this message and check later.</p>}
  {!busy&&!complete&&!error&&<p className="mt-3 text-xs text-slate-600 dark:text-slate-300">Release notes will appear after the new version is verified and opened.</p>}
  {complete&&<section className="mt-5 space-y-2">
   <h3 className="font-bold text-sm">What’s new</h3>
   {installedRelease.notes.length?<ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{installedRelease.notes.map((note,i)=><li key={i}>{note}</li>)}</ul>:<p className="text-sm text-slate-600 dark:text-slate-300">Release notes are not available for this version.</p>}
  </section>}
  {!busy&&<div className="mt-6 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
   {!complete&&<button type="button" onClick={close} className="min-h-11 rounded-xl px-4 text-sm font-bold border border-slate-200 dark:border-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-600">{error?"Close":"Later"}</button>}
   <button type="button" disabled={!complete&&(!available||!!reason)} onClick={complete?close:onUpdate} className="min-h-11 rounded-xl px-5 bg-[#c2410c] text-white text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600">{complete?"Done":error?"Retry update":"Update now"}</button>
  </div>}
 </dialog>;
}
