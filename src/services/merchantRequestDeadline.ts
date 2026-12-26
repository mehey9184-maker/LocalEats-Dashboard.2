/** Bound token retrieval, network and response parsing; late continuations cannot publish. */
export async function merchantRequestDeadline<T>(
 work:(signal:AbortSignal,check:()=>void)=>Promise<T>,
 current:()=>boolean,
 timeoutMs=12_000,
):Promise<T>{
 const controller=new AbortController();
 const check=()=>{if(controller.signal.aborted)throw controller.signal.reason;if(!current())throw Error("Your session changed. Refresh before retrying.");};
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  return await Promise.race([
   new Promise<never>((_,reject)=>{timer=setTimeout(()=>{const error=Error("Request timed out. Check your connection and try again.");controller.abort(error);reject(error);},timeoutMs);}),
   (async()=>{check();const value=await work(controller.signal,check);check();return value;})(),
  ]);
 }finally{clearTimeout(timer);}
}
