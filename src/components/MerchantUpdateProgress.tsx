import {useEffect,useRef} from "react";
import type {MerchantUpdateProgress as Progress} from "../utils/appUpdate";
export function MerchantUpdateProgress({progress,phase}:{progress:Progress|null;phase:"checking"|"reopening"}){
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
