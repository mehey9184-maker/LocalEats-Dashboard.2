export type DiagnosticType = "websocket" | "api_gateway" | "database" | "offline_sync" | "general";
export interface DiagnosticOptions {
  code?: string; closeCode?: number; closeReason?: string; details?: string; latencyMs?: number; type?: DiagnosticType;
}
export interface DiagnosticEntry {
  id: string; timestamp: string; context: string; message: string; code?: string;
  closeCode?: number; closeReason?: string; details?: string; latencyMs?: number; type?: DiagnosticType;
}
const knownContexts = new Map<string, DiagnosticType>([
  ["Shops Service","api_gateway"],["Orders Service","api_gateway"],["Menu Service","api_gateway"],
  ["window_uncaught_error","general"],["unhandled_promise_rejection","general"],
]);
const knownCodes = new Set(["42501","42703","23505","23503","PGRST116","PGRST301","JWT_EXPIRED","NETWORK_OFFLINE","TIMEOUT"]);
const knownTypes = new Set<DiagnosticType>(["websocket","api_gateway","database","offline_sync","general"]);
const knownCloseCodes = new Set([1000,1001,1002,1003,1005,1006,1007,1008,1009,1011,1012,1013,1015,4000,4001,4002,4003,4004]);

/** Build an allowlisted diagnostic. Raw context, errors, payloads and arbitrary
 * fields remain transient inputs, never persisted or included in the result. */
export function safeDiagnosticEntry(context: string,error: unknown,options?: DiagnosticOptions): DiagnosticEntry {
  let raw="", providerCode: unknown;
  try {
    if(typeof error==="string") raw=error.toLowerCase();
    else if(error&&typeof error==="object"){
      const obj=error as Record<string,unknown>;
      if(typeof obj.message==="string") raw=obj.message.toLowerCase();
      providerCode=obj.code;
    }
  } catch { /* inaccessible error objects are generic */ }
  const offeredCode=options?.code??providerCode;
  const code=typeof offeredCode==="string"&&knownCodes.has(offeredCode)?offeredCode:undefined;
  const closeCode=typeof options?.closeCode==="number"&&knownCloseCodes.has(options.closeCode)?options.closeCode:undefined;
  const type=options?.type&&knownTypes.has(options.type)?options.type:knownContexts.get(context)??"general";
  const normalizedContext=knownContexts.has(context)?context:"App notice";
  let message="An unexpected notice occurred. Check your connection and retry.";
  if(code==="JWT_EXPIRED"||/token expired|jwt expired|session has expired/.test(raw))message="Your session has expired. Please sign in again.";
  else if(code==="42501"||code==="PGRST301"||/permission denied|access restricted|unauthorized|row-level security/.test(raw))message="Access restricted. Try signing in again or contact support.";
  else if(code==="TIMEOUT"||/timeout|timed out/.test(raw))message="Request timed out. Please check your connection and retry.";
  else if(code==="NETWORK_OFFLINE"||/failed to fetch|network|offline|connection unavailable/.test(raw))message="Connection interrupted. Reconnect and retry.";
  else if(code==="PGRST116")message="Record unavailable. Refresh and check again.";
  else if(code==="23505")message="A matching record already exists. Refresh before retrying.";
  else if(code==="42703"||code==="23503")message="Service data temporarily unavailable. Refresh or contact support.";
  const latency=options?.latencyMs;
  return {
    id:`${Date.now()}-${Math.random().toString(36).substring(2,7)}`,
    timestamp:new Date().toISOString(),context:normalizedContext,message,code,closeCode,
    latencyMs:typeof latency==="number"&&Number.isFinite(latency)&&latency>=0&&latency<=120000?Math.round(latency):undefined,
    type,
  };
}
