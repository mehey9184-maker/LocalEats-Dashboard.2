import React from "react";
import { AlertCircle } from "lucide-react";

/** Persistent merchant availability warning. The parent owns every availability write. */
export function MerchantAvailabilityNotice({onOpen,available=false,orderingEnabled=false}:{available?:boolean;orderingEnabled?:boolean;onOpen:()=>void|Promise<void>}) {
  if(available) return orderingEnabled ? null : (
    <p role="status" className="mx-auto mb-3 w-fit max-w-full rounded-2xl border border-outline-variant px-3 py-2 text-center text-xs font-semibold text-on-surface-variant sm:hidden">
      Open for browsing · Pickup ordering paused
    </p>
  );
  return (
    <section aria-label="Store availability" className="mx-auto mb-3 w-fit max-w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-error/30 bg-error-container px-3 py-1 text-error">
      <p role="status" className="inline-flex items-center gap-2 text-xs font-semibold">
        <AlertCircle size={16} aria-hidden="true" className="shrink-0"/>
        <span>{orderingEnabled?"Store closed · Not receiving orders":"Store closed · Pickup ordering paused"}</span>
      </p>
      <button type="button" onClick={onOpen} className="le-compact-target shrink-0 text-xs font-bold">
        <span className="le-compact-visual bg-error text-on-error">{orderingEnabled?"Go online now":"Open shop only"}</span>
      </button>
    </section>
  );
}

export function MerchantHeaderAvailability({available,orderingEnabled,holidayMode,onToggle}:{available:boolean;orderingEnabled:boolean;holidayMode?:boolean;onToggle:()=>void|Promise<void>}) {
  return (
    <button type="button" onClick={onToggle}
      aria-label={available ? orderingEnabled ? "Shop available · Pickup pilot — change availability" : "Shop available · Pickup checkout disabled — change availability" : "Shop unavailable — change availability"}
      title={available ? orderingEnabled ? "Shop available · Pickup pilot — change availability" : "Shop available · Pickup checkout disabled — change availability" : "Shop unavailable — change availability"}
      className="hidden sm:flex min-h-11 min-w-11 items-center justify-center px-0.5 rounded-full text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary active:opacity-80">
      <span className={`le-compact-visual border gap-1.5 ${available?"bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-300":"bg-error/10 text-error border-error/20"} ${holidayMode?"ring-2 ring-error/50":""}`}>
        <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${available?"bg-emerald-500":"bg-error"}`}/>
        <span>{available ? "Available" : "Closed"}</span>
        {available && !orderingEnabled && <span className="text-[10px]">· Pickup off</span>}
      </span>
    </button>
  );
}
