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
export function readMerchantWorkerBuild(worker:ServiceWorker|null|undefined,origin:string):Promise<string|null>{
 if(!worker||!isRootAppWorker(worker,origin))return Promise.resolve(null);
 return new Promise(resolve=>{
  const channel=new MessageChannel();let done=false;
  const finish=(value:string|null)=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();resolve(value)};
  const timer=setTimeout(()=>finish(null),1500);
  channel.port1.onmessage=event=>{
   const value=event.data?.build;
   finish(event.data?.type==="merchant-app-build"&&typeof value==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(value)?value:null);
  };
  try{worker.postMessage({type:"merchant-app-build"},[channel.port2]);}catch{finish(null);}
 });
}
