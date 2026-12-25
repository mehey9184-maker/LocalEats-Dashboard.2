import React, {useLayoutEffect,useRef} from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Inbox, AlertTriangle, ArrowRight } from "lucide-react";
import type { MerchantNoticeTopic } from "../hooks/usePageNotificationAttention";
import { Order, MenuItem } from "../types";
import { clsx, type ClassValue } from "clsx";
import {noticeSummaryState, type MerchantReadState} from "../services/merchantOrderPresentation";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface NotificationCenterSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  menuItems: MenuItem[];
  orderState: MerchantReadState;
  menuState: MerchantReadState;
  onRetry: () => void;
  onPreviewTestNotice?: (topic: MerchantNoticeTopic) => void;
}

export const NotificationCenterSidePanel: React.FC<NotificationCenterSidePanelProps> = ({
  isOpen,
  onClose,
  orders,
  menuItems,
  orderState,menuState,onRetry,
  onPreviewTestNotice,
}) => {
  const dialogRef=useRef<HTMLDialogElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const reduceMotion=useReducedMotion();
  useLayoutEffect(()=>{
    if(!isOpen)return;
    const dialog=dialogRef.current;
    if(!dialog)return;
    const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
    dialog.showModal();
    closeRef.current?.focus();
    return ()=>{
      if(dialog.open)dialog.close();
      if(opener?.isConnected)opener?.focus();
    };
  },[isOpen]);
  const pendingOrdersCount = Array.isArray(orders)
    ? orders.filter((o) => o && (o.status === "pending" || o.status === "accepted")).length
    : 0;
  const lowStockItems = Array.isArray(menuItems)
    ? menuItems.filter((m) => m && typeof m.stock_quantity === "number" && m.stock_quantity < 5)
    : [];

  const alerts = [];
  const summary=noticeSummaryState(orderState,menuState);

  if (pendingOrdersCount > 0) {
    alerts.push({
      id: "orders",
      type: "info",
      icon: <Inbox size={16} />,
      title: "Active Orders",
      message: `${pendingOrdersCount} active orders need attention${orderState==="fresh"?".":" in the last confirmed list."}`,
      time: orderState==="fresh"?"Current":"Last confirmed",
    });
  }

  if (lowStockItems.length > 0) {
    alerts.push({
      id: "inventory",
      type: "warning",
      icon: <AlertTriangle size={16} />,
      title: "Low Inventory",
      message: `${lowStockItems.length} items ${menuState==="fresh"?"are running":"were last confirmed"} low on stock.`,
      time: menuState==="fresh"?"Current":"Last confirmed",
    });
  }

  return (
    isOpen ? (
        <dialog ref={dialogRef} aria-label="Notification Center"
          className="fixed inset-0 m-0 h-full w-full max-h-none max-w-none bg-transparent p-0 text-on-surface backdrop:bg-black/20 backdrop:backdrop-blur-sm"
          onCancel={e=>{e.preventDefault();onClose();}}
          onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
          <motion.div
            initial={{ x: reduceMotion ? 0 : "100%" }}
            animate={{ x: 0 }}
            transition={reduceMotion ? {duration:0} : { type: "spring", damping: 25, stiffness: 200 }}
            className="ml-auto w-full max-w-sm h-full bg-surface-container-lowest border-l border-outline-variant/20 shadow-[-8px_0_32px_-12px_rgba(0,0,0,0.1)] flex flex-col"
          >
            <div className="p-5 flex justify-between items-center border-b border-outline-variant/10">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-primary/10 rounded-xl text-primary">
                  <Inbox size={20} />
                </div>
                <h3 className="font-bold text-on-surface">Notification Center</h3>
              </div>
              <button
                ref={closeRef} type="button" aria-label="Close notifications" onClick={onClose}
                className="h-11 w-11 flex items-center justify-center hover:bg-surface-container-low rounded-full transition-colors text-on-surface-variant hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <ArrowRight size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {onPreviewTestNotice && (
                <section aria-label="Preview navigation attention tester"
                  className="rounded-2xl border border-dashed border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-2">
                  <p className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                    Preview only · Test page icon animation
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    This only shakes an icon. It does not create a notification or order.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      ["new_order","Orders"],["inventory_low","Menu"],
                      ["rider","Riders"],["marketing","Marketing"],
                      ["payment","Payments"],["settings","Settings"]
                    ] as const).map(([topic,label])=>(
                      <button key={topic} type="button"
                        onClick={()=>onPreviewTestNotice(topic)}
                        className="min-h-9 rounded-lg bg-white dark:bg-zinc-900 border border-amber-300/70 px-3 text-xs font-semibold text-on-surface">
                        Shake {label}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {summary.retry&&<div role="status" className="rounded-xl border border-amber-500/30 p-3 text-xs space-y-2">
                <p className="font-bold">Notification summary not verified</p>
                <p>Some order or inventory information is unavailable. Check again before assuming there are no alerts.</p>
                <button type="button" onClick={onRetry} className="min-h-11 px-3 font-bold text-primary">Retry summary</button>
              </div>}
              {alerts.length === 0 && summary.current ? (
                <div className="text-center p-8 mt-10">
                  <div className="w-16 h-16 bg-surface-container-highest rounded-full flex items-center justify-center mx-auto mb-4 text-on-surface-variant/40">
                    <Inbox size={32} />
                  </div>
                  <h4 className="font-bold text-on-surface">No new notifications</h4>
                  <p className="text-xs text-on-surface-variant mt-2">You're all caught up!</p>
                </div>
              ) : (
                alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-4 rounded-2xl border border-outline-variant/10 bg-surface-container-lowest shadow-sm flex flex-col gap-2 relative overflow-hidden group"
                  >
                    {alert.type === "warning" && (
                      <div className="absolute top-0 left-0 w-1 h-full bg-amber-500"></div>
                    )}
                    {alert.type === "info" && (
                      <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                    )}
                    {alert.type === "success" && (
                      <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                    )}

                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "p-2 rounded-xl shrink-0 text-white",
                          alert.type === "warning"
                            ? "bg-amber-500"
                            : alert.type === "info"
                              ? "bg-blue-500"
                              : "bg-emerald-500",
                        )}
                      >
                        {alert.icon || <Inbox size={16} />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <h4 className="text-sm font-bold text-on-surface">{alert.title}</h4>
                          <span className="text-[10px] font-medium text-on-surface-variant/60 whitespace-nowrap ml-2">
                            {alert.time}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </dialog>
      ) : null
  );
};
