import React, { useEffect, useState, useCallback } from "react";
import { Wifi, WifiOff, RefreshCw, Layers, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import { getFreshChannel } from "../lib/supabase";
import { getQueuedMutations } from "../utils/offlineSyncQueue";
import { logNetworkError } from "../utils/errorHandler";

interface ConnectivityMonitorProps {
  supabase: typeof import('../lib/supabase').supabase;
  onOpenDiagnostics?: () => void;
  className?: string;
}

export type ConnectionHealth = "connected" | "degraded" | "connecting" | "offline";

export function ConnectivityMonitor({ supabase, onOpenDiagnostics, className }: ConnectivityMonitorProps) {
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [healthStatus, setHealthStatus] = useState<ConnectionHealth>("connecting");
  const [wsStatus, setWsStatus] = useState<"SUBSCRIBED" | "CONNECTING" | "CLOSED" | "CHANNEL_ERROR" | "TIMED_OUT">("CONNECTING");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [pendingSyncs, setPendingSyncs] = useState<number>(0);

  // 1. Fetch & poll queued offline mutations count
  const updatePendingCount = useCallback(async () => {
    try {
      const items = await getQueuedMutations();
      setPendingSyncs(items.length);
    } catch {
      // ignore IndexedDB read error
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void updatePendingCount(); });

    const handleQueueUpdated = () => updatePendingCount();
    window.addEventListener("offline_queue_updated", handleQueueUpdated);
    window.addEventListener("online", updatePendingCount);

    const interval = setInterval(updatePendingCount, 5000);

    return () => {
      window.removeEventListener("offline_queue_updated", handleQueueUpdated);
      window.removeEventListener("online", updatePendingCount);
      clearInterval(interval);
    };
  }, [updatePendingCount]);

  // 2. Track network online/offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // App re-reads authoritative data on reconnect; no Firestore replay.
    };
    const handleOffline = () => {
      setIsOnline(false);
      setHealthStatus("offline");
      logNetworkError("connectivity_monitor", "Browser entered offline state", {
        type: "api_gateway",
        code: "BROWSER_OFFLINE",
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [supabase]);

  // 3. Perform real-time Supabase API Gateway & WebSocket Health Check
  const checkHealth = useCallback(async () => {
    if (!navigator.onLine) {
      setHealthStatus("offline");
      setLatencyMs(null);
      return;
    }

    const startTime = performance.now();
    try {
      // API Gateway Latency Ping
      const { error } = await supabase.from("shops").select("id").limit(1);
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      setLatencyMs(latency);

      if (error) {
        logNetworkError("api_gateway_ping", error, {
          latencyMs: latency,
          type: "api_gateway",
        });
        setHealthStatus("degraded");
      } else {
        if (latency > 800) {
          setHealthStatus("degraded");
        } else {
          setHealthStatus("connected");
        }
      }
    } catch (err: unknown) {
      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);
      setLatencyMs(latency);
      setHealthStatus("offline");
      logNetworkError("api_gateway_ping_exception", err, {
        latencyMs: latency,
        type: "api_gateway",
      });
    }
  }, [supabase]);

  // 4. Set up persistent Realtime Channel monitoring
  useEffect(() => {
    if (!isOnline) return;

    let wsChannel: ReturnType<typeof getFreshChannel> | undefined;

    try {
      wsChannel = getFreshChannel("system_connectivity_monitor");
      wsChannel.subscribe((status) => {
        // The Firestore adapter does not implement a Supabase RealtimeChannel.
        if (status === "SUBSCRIBED" || status === "CONNECTING" || status === "CLOSED" ||
            status === "CHANNEL_ERROR" || status === "TIMED_OUT") setWsStatus(status);
        if (status === "SUBSCRIBED") {
          setHealthStatus((prev) => (prev === "offline" ? "degraded" : "connected"));
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setHealthStatus("degraded");
          logNetworkError("supabase_websocket_closed", `Realtime adapter status: ${status}`, {
            type: "websocket",
            closeCode: status === "TIMED_OUT" ? 4004 : 1006,
            closeReason: `Channel state transition to ${status}`,
          });
        }
      });
    } catch (err) {
      logNetworkError("supabase_websocket_init_error", err, { type: "websocket" });
    }

    // Ping check every 60 seconds (relaxed to prevent pool exhaustion)
    queueMicrotask(() => { void checkHealth(); });
    const interval = setInterval(checkHealth, 60000);

    return () => {
      clearInterval(interval);
      if (wsChannel) {
        supabase.removeChannel(wsChannel);
      }
    };
  }, [isOnline, checkHealth, supabase]);

  // Legacy offline records are review-only; never replay their mutations.
  const handleTriggerSync = (event: React.MouseEvent) => {
    event.stopPropagation();
    void updatePendingCount();
    toast.warning("Legacy offline changes require review. Nothing was synchronized.", {
      description: "Compare them with authoritative orders and menu data before acting.",
    });
  };

  // Color mappings based on connection health stability
  const getBadgeStyles = () => {
    if (!isOnline || healthStatus === "offline") {
      return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20 hover:bg-rose-500/20";
    }
    if (healthStatus === "degraded" || healthStatus === "connecting") {
      return "bg-amber-500/10 text-amber-800 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20";
    }
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20";
  };

  const getDotStyles = () => {
    if (!isOnline || healthStatus === "offline") return "bg-rose-500";
    if (healthStatus === "degraded" || healthStatus === "connecting") return "bg-amber-500 animate-pulse";
    return "bg-emerald-500 animate-pulse";
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* 1. Sync Pending Counter Badge (Visible in top header when items are pending) */}
      {pendingSyncs > 0 && (
        <button
          onClick={handleTriggerSync}
          className="le-compact-target text-[11px] font-bold text-amber-950 dark:text-amber-200"
          title="Legacy offline records require review and will not be automatically replayed"
        >
          <span className="le-compact-visual gap-1.5 border border-amber-400/30 bg-amber-100 dark:bg-amber-950/50"><Layers size={12} /><span>{pendingSyncs} REVIEW</span></span>
        </button>
      )}

      {/* 2. Persistent Connectivity Status Indicator */}
      <button
        onClick={onOpenDiagnostics}
        className="le-compact-target shrink-0 text-xs font-bold select-none"
        aria-label={`Connection ${!isOnline || healthStatus==="offline"?"offline":healthStatus} — open diagnostics`}
        title={`Realtime WS: ${wsStatus} | Gateway: ${latencyMs ?? 0}ms (Click for Diagnostics)`}
      >
        <span className={cn("le-compact-visual gap-1 border",getBadgeStyles())}>
        <span className={cn("w-2 h-2 rounded-full shrink-0", getDotStyles())} />

        {/* Icon */}
        {!isOnline || healthStatus === "offline" ? (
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
          {!isOnline
            ? "Offline"
            : healthStatus === "connecting"
            ? "Connecting"
            : healthStatus === "degraded"
            ? "Degraded"
            : "Connected"}
        </span>

        {/* Latency badge */}
        {isOnline && latencyMs !== null && healthStatus !== "offline" && (
          <span className="text-[10px] font-mono opacity-80 hidden xl:inline border-l border-current/20 pl-1.5">
            {latencyMs}ms
          </span>
        )}
        </span>
      </button>
    </div>
  );
}
