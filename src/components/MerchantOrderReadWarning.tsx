import React from "react";

/** Same authoritative-order warning on timeout or ordinary read failure. */
export function MerchantOrderReadWarning({lastSuccessAt,onRetry}:{lastSuccessAt:number|null;onRetry:()=>void}){
 return <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
  <span>Order list could not be verified. It may be out of date; do not assume there are no new orders. {lastSuccessAt ? `Last confirmed sync: ${new Date(lastSuccessAt).toLocaleTimeString()}.` : "No confirmed order sync yet."}</span>
  <button type="button" className="rounded-lg border border-current px-3 py-2 font-bold" onClick={onRetry}>Retry order sync</button>
 </div>;
}
