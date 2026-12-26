export const MERCHANT_RECOVERY_PARAM="localeats-merchant-recovery";
// Revalidate the static app document on a normal navigation. Only a network
// failure uses the existing offline shell; API responses and user data are not cached here.
export async function freshAppShell(
  request: Request,
  network: typeof fetch,
  offline: () => Promise<Response | undefined>,
): Promise<Response> {
  try {
    return await network(request, {cache: "no-cache"});
  } catch (error) {
    const cached = await offline();
    if (cached) return cached;
    throw error;
  }
}

export function isRootAppWorker(worker: ServiceWorker | null | undefined, origin: string): boolean {
  if (!worker) return false;
  try {
    const url = new URL(worker.scriptURL);
    return url.origin === origin && url.pathname === "/sw.js";
  } catch { return false; }
}

// Never interrupt an order or unsaved menu form. Notify only when a replacement
// root app worker takes control, not the first install or a Firebase worker.
export function observeRootUpdate(
  container: Pick<ServiceWorkerContainer, "controller" | "addEventListener" | "removeEventListener">,
  origin: string,
  onUpdate: () => void,
): () => void {
  let previous = container.controller;
  const changed = () => {
    const next = container.controller;
    const replaced = previous && previous !== next && isRootAppWorker(previous, origin) && isRootAppWorker(next, origin);
    previous = next;
    if (replaced) onUpdate();
  };
  container.addEventListener("controllerchange", changed);
  return () => container.removeEventListener("controllerchange", changed);
}

// Expose only a confirmed worker build different from the app running in this tab.
// A dismissed notice stays quiet until a distinct deployment becomes current.
export function newerMerchantBuild(running:string,worker:string|null,dismissed:string|null):string|null{
 return worker&&worker!==running&&worker!==dismissed?worker:null;
}
export function readMerchantWorkerBuild(worker:ServiceWorker|null|undefined,origin:string,type:"merchant-app-build"|"merchant-app-stage"="merchant-app-build"):Promise<string|null>{
 if(!worker||!isRootAppWorker(worker,origin))return Promise.resolve(null);
 return new Promise(resolve=>{
  const channel=new MessageChannel();let done=false;
  const finish=(value:string|null)=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();resolve(value)};
  const timer=setTimeout(()=>finish(null),1500);
  channel.port1.onmessage=event=>{
   const value=event.data?.build;
   finish(event.data?.type===type&&typeof value==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(value)?value:null);
  };
  try{worker.postMessage({type},[channel.port2]);}catch{finish(null);}
 });
}

export type MerchantUpdateProgress={checked:number;total:number};
export type MerchantWorkerContainer=Pick<ServiceWorkerContainer,"controller"|"getRegistration"|"addEventListener"|"removeEventListener">;
function workerOperation(worker:ServiceWorker,type:"merchant-verify-candidate"|"merchant-activate-build",build:string,progress:(p:MerchantUpdateProgress)=>void,timeoutMs=15000):Promise<void>{
 return new Promise((resolve,reject)=>{
  const channel=new MessageChannel();let complete=false,checked=0,total=0;
  const finish=(error?:Error)=>{if(complete)return;complete=true;clearTimeout(timer);channel.port1.close();if(error)reject(error);else resolve();};
  const timer=setTimeout(()=>finish(Error("Update check timed out. Keep this page and try later.")),timeoutMs);
  channel.port1.onmessage=({data})=>{
   if(data?.type!==type)return;
   if(data.status==="progress"){
    if(!Number.isInteger(data.checked)||!Number.isInteger(data.total)||data.total<=0||data.total>300||
      data.checked<checked||data.checked>data.total||(total!==0&&data.total!==total))return finish(Error("Invalid update verification."));
    checked=data.checked;total=data.total;progress({checked,total});return;
   }
   if(data.status==="tabs-open")return finish(Error("Close other LocalEats Dashboard tabs after saving their work, then try again."));
   const success=type==="merchant-verify-candidate"?"verified":"activating";
   if(data.status===success&&data.build===build&&total>0&&checked===total)return finish();
   return finish(Error("The new static app files could not be verified. Keep using this page."));
  };
  try{worker.postMessage({type,build},[channel.port2]);}catch{finish(Error("The update worker is unavailable."));}
 });
}
/** The requesting tab must remain idle, and the actual selected controller
 * must identify the requested build before any caller may reopen. */
export async function applyMerchantUpdate(container:MerchantWorkerContainer,origin:string,build:string,
 canProceed:()=>boolean,onProgress:(p:MerchantUpdateProgress)=>void,onPhase:(phase:"checking"|"reopening")=>void=()=>{},
){
 const check=()=>{if(!canProceed())throw Error("Finish the current work before updating. This page has been kept.");};
 check();
 const registration=await container.getRegistration("/");
 if(!registration||!isRootAppWorker(registration.active,origin))throw Error("The dashboard update is unavailable.");
 const waiting=registration.waiting;
 onPhase("checking");
 if(waiting&&isRootAppWorker(waiting,origin)&&await readMerchantWorkerBuild(waiting,origin,"merchant-app-stage")===build){
  await workerOperation(waiting,"merchant-verify-candidate",build,onProgress);check();
  if(registration.waiting!==waiting)throw Error("Another dashboard update arrived. Try again.");
  onPhase("reopening");
  // The worker re-verifies the staged cache and refuses other open tabs, rather than racing them.
  const previous=container.controller;
  await workerOperation(waiting,"merchant-activate-build",build,()=>{});check();
  // Do not repeatedly message the old controller during takeover: doing so
  // can keep its extendable events alive and prevent browser activation.
  await new Promise<void>((resolve,reject)=>{
   let done=false;
   const finish=(error?:Error)=>{if(done)return;done=true;clearTimeout(timer);container.removeEventListener("controllerchange",changed);if(error)reject(error);else resolve();};
   const changed=()=>{if(container.controller&&container.controller!==previous)finish();};
   const timer=setTimeout(()=>finish(Error("The new version did not take control. Keep this page open and retry later.")),12000);
   container.addEventListener("controllerchange",changed);changed();
  });
  if(!isRootAppWorker(container.controller,origin)||await readMerchantWorkerBuild(container.controller,origin)!==build)
   throw Error("The controlling dashboard build did not match the update. Keep this page and retry.");
  check();return;
 }
 // Natural takeover or a different tab may have activated a release. Never
 // assume that event itself is proof; verify the exact controlling build.
 const worker=container.controller;
 if(!worker||!isRootAppWorker(worker,origin)||await readMerchantWorkerBuild(worker,origin)!==build)
  throw Error("The available dashboard version changed. Try again.");
 await workerOperation(worker,"merchant-verify-candidate",build,onProgress);
 if(container.controller!==worker||await readMerchantWorkerBuild(worker,origin)!==build)
  throw Error("The dashboard version changed. Keep this page and try again.");
 onPhase("reopening");check();
}
