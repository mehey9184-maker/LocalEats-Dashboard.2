import React,{useContext,useId,useState} from "react";
import {Check, X, Loader2} from "lucide-react";
import {toast} from "sonner";
import {useIsPresent} from "framer-motion";
import type {Order} from "../types";
import type {PreviewTestPickupOrder} from "./PreviewFakeOrders";
import {MerchantApi} from "../services/MerchantApi";
import {pickupOrderingEnabled,type PickupAction} from "../services/merchantPickupPolicy";
import {pickupState,pickupPaymentLabel,pickupAmountLabel,merchantOrderReference} from "../services/merchantPickupPolicy";
import {isMerchantPreviewSimulatorEnabled} from "../services/merchantPreviewSimulator";
import {pickupPaymentMethodLabel,pickupPaymentConfirmationPrompt,pickupCollectionLabel} from "../services/merchantPickupPresentation";
import {pickupNeedsUncollectedAttention,pickupWaitLabel} from "../services/pickupNoShow";
import {OrderReadFreshContext} from "../services/merchantOrderReadContext";

type SimulatedTransition = (action: PickupAction, extra: Record<string,unknown>) => Promise<void> | void;

// Format an order's phone for dialing; malformed text must not become a different number.
function customerCallHref(order:{delivery_type?:unknown;id?:unknown;phone?:unknown}):string|null {
 if(order.delivery_type!=="collection" || !order.id || String(order.id).startsWith("FAKE-") ||
   typeof order.phone!=="string" || !/^\+?[\d\s().-]+$/.test(order.phone.trim()))return null;
 const phone=order.phone.trim().replace(/[\s().-]/g,"");
 return /^\+?\d{7,15}$/.test(phone)?`tel:${phone}`:null;
}

export function PickupOrderActions({order,onSimulate,compact=false,recoveryOnly=false,queueSummary=false,testShop=false,mobileCompact=false}:{order:Order|PreviewTestPickupOrder;onSimulate?:SimulatedTransition;compact?:boolean;recoveryOnly?:boolean;queueSummary?:boolean;testShop?:boolean;mobileCompact?:boolean}){
 const readFresh=useContext(OrderReadFreshContext);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const [activeAction,setActiveAction]=useState<string|null>(null);
 const isPresent=useIsPresent();
 const [confirmation,setConfirmation]=useState<{orderId:string;revision:number;action:string}|null>(null);
 const disabledHintId=useId();
 // ONLY fake order IDs on the guarded no-write Preview may bypass the real pickup write gate.
 const simulated=!!onSimulate && isMerchantPreviewSimulatorEnabled() &&
   typeof order?.id==="string" && /^FAKE-L1C3-[0-9]+$/.test(order.id);
 let status:string;
 try{status=pickupState(order);}catch{return <p role="alert" className="text-xs text-amber-700">Pickup state unavailable. Required schema is not installed; no action was saved.</p>;}
 const methodLabel=pickupPaymentMethodLabel(order);
 const paymentLabel=status==="cancelled" && order.payment_status==="unpaid" ? "No payment recorded"
   : testShop ? (order.payment_status==="paid" ? "Simulated payment confirmed" : "Simulated payment pending")
   : pickupPaymentLabel(order);
 const collectedLabel=pickupCollectionLabel(order);
 const awaitingHandover=status==="ready_for_pickup" && order.payment_status==="paid";
 const waitLabel=pickupWaitLabel(order);
 const needsFollowUp=!simulated && !testShop && order.delivery_type==="collection" && !!order.id &&
   !String(order.id).startsWith("FAKE-") && pickupNeedsUncollectedAttention(order);
 const callHref=simulated||testShop?null:customerCallHref(order);
 const actions=status==="pending" ? ["Accept → Preparing","Reject"] : status==="preparing" ? ["Mark Ready"] : status==="ready_for_pickup" ?
  awaitingHandover ? ["Confirm handover"] : ["Confirm cash received","Confirm card-machine payment"] : [];
 const apiOrder=order as unknown as Record<string,unknown>;
 const pendingPath=simulated ? null : MerchantApi.getPendingPickupCommandPath(apiOrder);
 const pending=pendingPath!==null;
 const handoverPending=pendingPath==="collect";
 const paymentPending=pendingPath==="payment-confirmation" && (!busy || !activeAction);
 const canAct=simulated || pickupOrderingEnabled();
 const canStart=canAct && (simulated || readFresh);
 // Verification is never carried to another shop, order or revision.
 const showServerConfirmation=!simulated && !!confirmation &&
   confirmation.orderId===String(order?.id) && confirmation.revision===order?.revision;
 if(recoveryOnly && (!pending || !canAct))return null;
 const act=async(label:string)=>{
  if(busy || pending || !canAct || !canStart || !isPresent || showServerConfirmation)return;
  const action:PickupAction=label.startsWith("Accept") ? "accept" : label==="Reject" ? "reject" : label==="Mark Ready" ? "ready" : label==="Confirm handover" ? "collect" : "confirm_payment";
  const extra:Record<string,unknown>={};
  if(action==="reject"){
   const reason=window.prompt(simulated ? "TEST ONLY: Why would this sample order be rejected?" : "Why is this order rejected?");
   if(!reason?.trim())return;extra.reason=reason;
  }
  if(action==="confirm_payment"){
   const actualMethod=label.includes("cash") ? "cash" : "card_machine";
   const prompt=pickupPaymentConfirmationPrompt(order,actualMethod,testShop,simulated);
   if(!prompt){setError("Payment amount or order state unavailable. Refresh before confirming payment.");return;}
   if(!window.confirm(prompt))return;
   extra.payment_method=actualMethod;
  }
  if(action==="collect"){
   if(!window.confirm(simulated ? "TEST ONLY: Simulate food handover? Nothing will be marked collected in the real system." : testShop ? "TEST SHOP: record simulated collection of this order? No physical food is required." : "Confirm the food has actually been handed to the customer?"))return;
   extra.handover_confirmed=true;
  }
  setBusy(true);setActiveAction(label);setError("");setConfirmation(null);
  try{
   if(simulated) {
    // No MerchantApi call, no server confirmation event, no payment or real-order mutation.
    await onSimulate!(action,extra);
   } else {
    await MerchantApi.transitionPickupOrder(apiOrder,action,extra);
    // Only a verified API response can create a confirmation message.
    setConfirmation({orderId:String(order.id),revision:Number(order.revision),action:label});
    toast.success(action==="accept"?`Order #${merchantOrderReference(order)} accepted`:`Order #${merchantOrderReference(order)} · action confirmed`,{duration:2600});
    window.dispatchEvent(new Event("merchant-pickup-order-confirmed"));
   }
  }
  catch(e){
   if(action==="collect" && !simulated){
    if(MerchantApi.getPendingPickupCommandPath(apiOrder)!=="collect")
     setError("Handover could not be confirmed. Refresh this order before trying again.");
   }else setError(e instanceof Error?e.message:"No change was confirmed. Retry the same action.");
  }
  finally{setBusy(false);setActiveAction(null);}
 };
 const retry=async()=>{
  if(busy || !canAct || !pending || simulated || !isPresent)return;
  setBusy(true);setError("");setConfirmation(null);
  try{
   await MerchantApi.retryPendingPickupOrder(apiOrder);
   setConfirmation({orderId:String(order.id),revision:Number(order.revision),action:"Previous pickup action"});
   toast.success(`Order #${merchantOrderReference(order)} · action confirmed`,{duration:2600});
   window.dispatchEvent(new Event("merchant-pickup-order-confirmed"));
  }catch(e){
   if(handoverPending){
    if(MerchantApi.getPendingPickupCommandPath(apiOrder)!=="collect")
     setError("Handover could not be confirmed. Refresh this order before trying again.");
   }else setError(e instanceof Error?e.message:"Outcome unconfirmed.");
  }finally{setBusy(false);setActiveAction(null);}
 };
 return <div data-ticket-payment-tone={mobileCompact?(paymentPending?"attention":order.payment_status==="paid"?"paid":status==="ready_for_pickup"?"attention":"neutral"):undefined} className={compact?"space-y-2 py-1":"space-y-2 py-2"} aria-busy={busy}>
  {testShop&&!compact&&<p className="text-xs font-bold text-amber-800 dark:text-amber-200">TEST SHOP · simulated fulfillment</p>}
  {simulated && !compact && <p className="text-[10px] font-bold text-amber-900 dark:text-amber-200">Sample pickup · No real order</p>}
  {compact && !recoveryOnly && !simulated && !paymentPending && <p data-ticket-payment-label className="text-[12px] font-medium text-on-surface-variant mb-1">{paymentLabel}</p>}
  {!compact && !awaitingHandover && !paymentPending && <p className="text-[12px] leading-5 font-semibold text-slate-700 dark:text-zinc-200">{queueSummary?null:<>Pickup · {status==="collected" ? "Collected" : status==="ready_for_pickup" ? "Ready" : status} · </>}{paymentLabel}</p>}
  {!paymentPending&&methodLabel&&<p data-ticket-method className="text-xs font-semibold text-on-surface-variant">{methodLabel}</p>}
  {collectedLabel&&<p className="text-xs font-semibold text-on-surface-variant">{collectedLabel}</p>}
  {!paymentPending && awaitingHandover && <p data-ticket-handover role="status" className="text-xs font-bold text-slate-800 dark:text-slate-100">{testShop?"Simulated payment · Awaiting simulated handover":"Paid · Awaiting handover"}</p>}
  {!compact && !paymentPending && <p className="text-xs">{pickupAmountLabel(order,testShop)}</p>}
  {!paymentPending && !recoveryOnly && needsFollowUp ? <div className="text-xs text-amber-800 dark:text-amber-200 space-y-1">
    <p role="status" className="font-semibold">Ready · unpaid · 30+ min since last status update</p>
    <details>
      <summary className="min-h-11 content-center cursor-pointer font-bold underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Follow up on unpaid pickup</summary>
      <ol className="list-decimal pl-5 space-y-2 leading-5">
        <li>Refresh the order and check the counter before contacting the customer. The timer measures time since the last status update.</li>
        <li>Ask whether the customer still plans to collect.
          {callHref ? <a className="block min-h-11 content-center underline font-bold" href={callHref}>Call customer</a> : <p>No valid customer phone is available on this order.</p>}
        </li>
      </ol>
      <p className="leading-5">Waiting for the customer keeps this order Ready and unpaid. Confirm payment only after receiving it, then confirm handover only after giving them the food.</p>
    </details>
  </div> : !paymentPending && !compact && status==="ready_for_pickup" && order.payment_status==="unpaid" && (
    <p role="status" className="text-xs font-semibold text-amber-700 dark:text-amber-200">
      {testShop?"Simulate payment before marking simulated handover. This is not revenue.":"Awaiting payment. Confirm payment before handing over food. Mark collected only after handover. Do not count this as revenue until payment and handover are confirmed."}
      {waitLabel && " · "+waitLabel}
    </p>
  )}
  {!recoveryOnly && !needsFollowUp && callHref && <a data-ticket-contact className="text-xs underline" href={callHref}>Call customer: {"phone" in order && typeof order.phone==="string" ? order.phone : ""}</a>}
  {!paymentPending && !handoverPending && actions.length>0 && <div role="group" aria-label="Pickup order actions" className="flex flex-wrap w-full items-stretch gap-2 min-w-0">
    {actions.map(label=>{
      const reject=label==="Reject";
      const accept=label.startsWith("Accept");
      const ready=label==="Mark Ready";
      const confirmed=showServerConfirmation&&confirmation?.action===label;
      return <button key={label} type="button"
        disabled={busy || pending || !canAct || !canStart || !isPresent || showServerConfirmation}
        onClick={()=>void act(label)}
        aria-label={reject ? (simulated ? "Reject fake order (reason required)" : "Reject order (reason required)") : accept ? "Accept order (starts preparing)" : label}
        aria-describedby={!canStart ? disabledHintId : undefined}
        data-ticket-action={mobileCompact?(reject?"reject":ready?"ready":accept?"accept":label==="Confirm handover"?"handover":"payment"):undefined}
        title={reject ? "Reject — requires a reason" : simulated ? "TEST ONLY: local sample, no real order" : pickupOrderingEnabled() ? (readFresh?"Confirm actual order facts":"Refresh orders before starting a new action") : "Requires separately approved pickup database activation"}
        className={`${!confirmed?"disabled:opacity-50":""} min-h-11 rounded-xl inline-flex items-center justify-center gap-1.5 font-bold text-xs sm:text-sm shadow-sm disabled:cursor-not-allowed motion-safe:active:scale-[0.98] transition-transform motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
          ${confirmed ? "min-w-[min(8rem,100%)] flex-1 px-2 sm:px-3 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : reject
            ? "w-11 shrink-0 border border-slate-200 bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            : ready
              ? "min-w-[min(8rem,100%)] flex-1 px-2 sm:px-3 bg-emerald-600 hover:bg-emerald-700 text-white"
              : accept
                ? "min-w-[min(8rem,100%)] flex-1 px-2 sm:px-3 bg-[#c2410c] hover:bg-[#9a3412] text-white"
                : "min-w-[min(8rem,100%)] flex-1 px-2 sm:px-3 bg-[#c2410c] hover:bg-[#9a3412] text-white"}` }
      >
        {reject?<><X size={17} strokeWidth={2.5} aria-hidden="true"/>{mobileCompact&&<span className="lemo-reject-label">Reject</span>}</>:<>
          {busy&&activeAction===label?<Loader2 size={16} strokeWidth={2.5} aria-hidden="true" className="motion-safe:animate-spin"/>:(accept||ready)&&<Check size={16} strokeWidth={2.5} aria-hidden="true"/>}
          <span className="min-w-0 [overflow-wrap:anywhere] text-center leading-snug">{busy&&activeAction===label?"Confirming…":confirmed?"Confirmed":accept?"Accept order":ready?"Mark ready":mobileCompact&&label==="Confirm cash received"?"Cash received":mobileCompact&&label==="Confirm card-machine payment"?"Card received":label}</span>
        </>}
      </button>;
    })}
  </div>}
  {busy && <p role="status" className="sr-only">{simulated ? "Simulating this step…" : "Confirming action…"}</p>}
  {paymentPending && !busy && <p role="alert" className="text-xs font-semibold text-amber-800 dark:text-amber-200">
    Payment confirmation pending for order #{merchantOrderReference(order)}. Do not take payment again.
    {canAct ? " Retry the original confirmation before handover." : " Keep the order open and verify payment with the shop."}
  </p>}
  {!simulated && canAct && pending && !activeAction && (handoverPending || paymentPending ? (
    <>
      {handoverPending && !busy && <p role="alert" className="text-xs font-semibold text-amber-800 dark:text-amber-200">Handover could not be confirmed for order #{merchantOrderReference(order)}. Retry only checks the original request for this same order; refresh to verify the latest status.</p>}
      <button type="button" className="min-h-11 w-full rounded-xl bg-orange-500 px-3 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" disabled={busy || !isPresent} onClick={()=>void retry()}>{paymentPending?"Retry payment confirmation":"Retry handover confirmation"}</button>
    </>
  ) : <button type="button" className="min-h-11 px-3 underline text-sm disabled:opacity-50" disabled={busy || !isPresent} onClick={()=>void retry()}>Retry previous action</button>)}
  {error && !paymentPending && <p role="alert">{error}</p>}
  {showServerConfirmation && !busy && !error && (
    <p role="status" aria-live="polite" className="sr-only">
      Shop service confirmed: {confirmation!.action}. Refreshing orders.
    </p>
  )}
  {!!actions.length && !canStart && <p id={disabledHintId} data-paused-hint={!canAct||undefined} className="text-xs text-on-surface-variant">{canAct?"Refresh orders before starting a new action. An available retry checks only the previous request.":"Pickup changes are paused. Payment and actual handover are separate confirmations."}</p>}
  {simulated && !compact && <p className="text-[10px] text-amber-800 dark:text-amber-200">Test actions stay in this browser; no payment or order is saved.</p>}
 </div>;
}
