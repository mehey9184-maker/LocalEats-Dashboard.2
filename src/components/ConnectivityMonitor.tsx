import React, { useEffect, useState, useRef } from "react";
import { Wifi, WifiOff, RefreshCw, Layers, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import type { ConnectionHealth } from "../services/merchantConnectionHealth";
import { getQueuedMutationCount } from "../utils/offlineSyncQueue";

interface ConnectivityMonitorProps {
  healthStatus: ConnectionHealth;
  onOpenDiagnostics?: () => void;
  className?: string;
}

export function ConnectivityMonitor({ healthStatus, onOpenDiagnostics, className }: ConnectivityMonitorProps) {
  const isOnline = healthStatus !== "offline";
  const statusLabel={offline:"Offline",connecting:"Checking",degraded:"Order sync failed","shop-verified":"Shop verified",connected:"Orders verified"}[healthStatus];

  const [pendingSyncs,setPendingSyncs]=useState<number|null>(null);
  const [countFailed,setCountFailed]=useState(false);
  const refreshRef=useRef<()=>void>(()=>{});

  useEffect(()=>{
    let active=true,running=false,queued=false;
    const refresh=async()=>{
      if(!active||document.hidden)return;
      if(running){queued=true;return;}
      running=true;
      try{
        const count=await getQueuedMutationCount();
        if(active){setPendingSyncs(count);setCountFailed(false);}
      }catch{
        if(active)setCountFailed(true);
      }finally{
        running=false;
        if(queued&&active){queued=false;void refresh();}
      }
    };
    const check=()=>{void refresh();};
    refreshRef.current=check;
    check();
    window.addEventListener("offline_queue_updated",check);
    window.addEventListener("online",check);
    window.addEventListener("focus",check);
    document.addEventListener("visibilitychange",check);
    // Cross-tab/legacy changes have a bounded visible fallback; not a server request.
    const interval=window.setInterval(check,60_000);
    return ()=>{
      active=false;
      refreshRef.current=()=>{};
      window.removeEventListener("offline_queue_updated",check);
      window.removeEventListener("online",check);
      window.removeEventListener("focus",check);
      document.removeEventListener("visibilitychange",check);
      window.clearInterval(interval);
    };
  },[]);

  // Legacy offline records are review-only; never replay their mutations.
  const handleTriggerSync = (event: React.MouseEvent) => {
    event.stopPropagation();
    refreshRef.current();
    toast.warning("Legacy offline changes require review. Nothing was synchronized.", {
      description: "Compare them with authoritative orders and menu data before acting.",
    });
  };

  // Color mappings based on connection health stability
  const getBadgeStyles = () => {
    if (!isOnline) {
      return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20 hover:bg-rose-500/20";
    }
    if (healthStatus === "degraded" || healthStatus === "connecting") {
      return "bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20";
    }
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20";
  };

  const getDotStyles = () => {
    if (!isOnline) return "bg-rose-500";
    if (healthStatus === "degraded" || healthStatus === "connecting") return "bg-amber-500 animate-pulse";
    return "bg-emerald-500 animate-pulse";
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* 1. Sync Pending Counter Badge (Visible in top header when items are pending) */}
      {(countFailed || (pendingSyncs!==null && pendingSyncs>0)) && (
        <button
          onClick={handleTriggerSync}
          className="le-compact-target text-[11px] font-bold text-amber-950 dark:text-amber-200"
          title="Legacy offline records require review and will not be automatically replayed"
        >
          <span className="le-compact-visual gap-1.5 border border-amber-400/30 bg-amber-100 dark:bg-amber-950/50"><Layers size={12} />{countFailed?<span>Review unavailable</span>:<span>{pendingSyncs} REVIEW</span>}</span>
        </button>
      )}

      {/* 2. Persistent Connectivity Status Indicator */}
      <button
        onClick={onOpenDiagnostics}
        className="le-compact-target shrink-0 text-xs font-bold select-none"
        aria-label={`Connection ${statusLabel} — open diagnostics`}
        title="Latest verified LocalEats connection status (Click for Diagnostics)"
      >
        <span className={cn("le-compact-visual gap-1 border",getBadgeStyles())}>
        <span className={cn("w-2 h-2 rounded-full shrink-0", getDotStyles())} />

        {/* Icon */}
        {!isOnline ? (
          <WifiOff size={14} className="shrink-0" />
        ) : healthStatus === "connecting" ? (
          <RefreshCw size={14} className="animate-spin shrink-0" />
        ) : healthStatus === "degraded" ? (
          <AlertCircle size={14} className="shrink-0" />
        ) : (
          <Wifi size={14} className="shrink-0" />
        )}

        {/* Status text */}
        <span className="font-extrabold tracking-tight hidden xs:inline text-[11px] uppercase">
          {statusLabel}
        </span>


        </span>
      </button>
    </div>
  );
}
