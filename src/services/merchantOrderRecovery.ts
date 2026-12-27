/**
 * A read-only, shop-scoped order refresh coordinator.
 *  - Coalesces overlapping manual/poll/focus/reconnect reads.
 *  - Ignores late success or failure after an account or shop change.
 *  - Never caches, writes, or fabricates merchant orders.
 */
export type MerchantOrderReadResult<T> =
  | {kind:"fresh";rows:T[]}
  | {kind:"failed";error:unknown}
  | {kind:"stale"};

export function createMerchantOrderReadCoordinator<T>(timeoutMs=10000) {
  let context:string|null=null;
  let generation=0;
  let inFlight:Promise<MerchantOrderReadResult<T>>|null=null;
  let controller:AbortController|null=null;

  function invalidate() {
    generation++;
    controller?.abort();
    controller=null;
    inFlight=null;
  }

  return {
    activate(nextContext:string|null):void {
      if(context===nextContext)return;
      context=nextContext;
      invalidate();
    },
    // A pre-command snapshot cannot confirm a later kitchen action.
    invalidate(expectedContext:string) {
      if (context===expectedContext) invalidate();
    },
    refresh(expectedContext:string,read:(signal:AbortSignal)=>Promise<T[]>):Promise<MerchantOrderReadResult<T>> {
      if(!expectedContext || context!==expectedContext) return Promise.resolve({kind:"stale"});
      if(inFlight)return inFlight;

      const ticket=generation;
      const attempt=new AbortController();
      controller=attempt;
      const timer=setTimeout(()=>attempt.abort(new Error("Merchant refresh timed out.")),timeoutMs);
      // Also release readers waiting for a token or a transport that ignores abort.
      const interrupted=new Promise<never>((_,reject)=>{
        attempt.signal.addEventListener("abort",()=>reject(attempt.signal.reason),{once:true});
      });
      // Defer the call one microtask so inFlight is set before any resolution.
      const response=Promise.resolve().then(()=>{
        attempt.signal.throwIfAborted();
        return read(attempt.signal);
      });
      const task:Promise<MerchantOrderReadResult<T>>=Promise.race([response,interrupted]).then(
        (rows):MerchantOrderReadResult<T>=>{
          if(generation!==ticket || context!==expectedContext)return {kind:"stale"};
          if(!Array.isArray(rows))return {kind:"failed",error:new Error("Merchant service returned an invalid list.")};
          return {kind:"fresh",rows};
        },
        (error):MerchantOrderReadResult<T>=>{
          if(generation!==ticket || context!==expectedContext)return {kind:"stale"};
          return {kind:"failed",error};
        }
      ).finally(()=>{
        clearTimeout(timer);
        if(inFlight===task){inFlight=null;controller=null;}
      });
      inFlight=task;
      return task;
    }
  };
}
