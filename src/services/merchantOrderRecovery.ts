/**
 * A read-only, shop-scoped order refresh coordinator.
 * - Coalesces overlapping manual/poll/focus/reconnect reads.
 * - Bounds the complete read, including token refresh, fetch, and body parse.
 * - Aborts and releases a stuck or superseded reader; a late result never wins.
 * - Never caches, writes, or fabricates merchant orders.
 */
export type MerchantOrderReadResult<T> =
  | {kind:"fresh";rows:T[]}
  | {kind:"failed";error:unknown}
  | {kind:"stale"};

// Shorter than the existing 15s active inbox cadence; it cannot freeze that cadence.
export const MERCHANT_ORDER_READ_TIMEOUT_MS=12_000;
export function createMerchantOrderReadCoordinator<T>({timeoutMs=MERCHANT_ORDER_READ_TIMEOUT_MS}:{timeoutMs?:number}={}) {
  let context:string|null=null;
  let generation=0;
  let inFlight:{task:Promise<MerchantOrderReadResult<T>>;controller:AbortController}|null=null;
  let latest:MerchantOrderReadResult<T>|null=null;

  // Clear both published and in-flight results without switching the shop.
  // A snapshot started before a confirmed command cannot refresh the inbox.
  function invalidate() {
    generation++;
    latest=null;
    const previous=inFlight;inFlight=null;
    previous?.controller.abort();
  }
  return {
    invalidate(expectedContext:string):boolean {
      if(context!==expectedContext)return false;
      invalidate();
      return true;
    },
    activate(nextContext:string|null):void {
      if(context===nextContext)return;
      context=nextContext;
      invalidate();
    },
    isCurrent(expectedContext:string,result:MerchantOrderReadResult<T>):boolean {
      return context===expectedContext&&latest===result&&result.kind!=="stale";
    },
    refresh(expectedContext:string,read:(signal:AbortSignal,current:()=>boolean)=>Promise<T[]>):Promise<MerchantOrderReadResult<T>> {
      if(!expectedContext || context!==expectedContext) return Promise.resolve({kind:"stale"});
      if(inFlight)return inFlight.task;
      latest=null;
      const ticket=generation,controller=new AbortController();
      const scopeCurrent=()=>generation===ticket&&context===expectedContext;
      const current=()=>scopeCurrent()&&!controller.signal.aborted;
      let abortListener:()=>void=()=>{};
      // Racing a local abort allows recovery even if Firebase token retrieval
      // or a transport ignores AbortSignal. Scope changes are silent, timeouts fail.
      const cancelled=new Promise<MerchantOrderReadResult<T>>(resolve=>{
        abortListener=()=>resolve(scopeCurrent()?{kind:"failed",error:new Error("Order refresh timed out. Retry to verify the latest orders.")}:{kind:"stale"});
        controller.signal.addEventListener("abort",abortListener,{once:true});
      });
      const timer=setTimeout(()=>controller.abort(),timeoutMs);
      const operation=Promise.resolve().then(async():Promise<MerchantOrderReadResult<T>>=>{
        if(!current())return {kind:"stale"};
        try{
          const rows=await read(controller.signal,current);
          if(!current())return {kind:"stale"};
          if(!Array.isArray(rows))return {kind:"failed",error:new Error("Order service returned an invalid list.")};
          return {kind:"fresh",rows};
        }catch(error){return current()?{kind:"failed",error}:{kind:"stale"};}
      });
      const task=Promise.race([cancelled,operation]).then(result=>{
        // Only this still-current attempt may publish its result. The caller
        // rechecks isCurrent immediately before applying React state as well.
        if(inFlight?.task!==task||!scopeCurrent())return {kind:"stale"} as const;
        latest=result;return result;
      }).finally(()=>{
        clearTimeout(timer);
        controller.signal.removeEventListener("abort",abortListener);
        if(inFlight?.task===task)inFlight=null;
      });
      inFlight={task,controller};
      return task;
    }
  };
}
