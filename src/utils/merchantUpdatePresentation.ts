import type {MerchantUpdateProgress} from "./appUpdate.ts";

const key="localeats-merchant-completed-build-v1";
const buildId=(value:unknown):value is string=>typeof value==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(value);
const markerLifetime=10*60_000;
type Marker={source:string;target:string;createdAt:number};
type MarkerStorage=Pick<Storage,"getItem"|"setItem"|"removeItem">;

export function merchantCheckedPercentage(progress:MerchantUpdateProgress|null):number|null {
 if(!progress||!Number.isInteger(progress.checked)||!Number.isInteger(progress.total)||progress.total<=0||
    progress.total>300||progress.checked<0||progress.checked>progress.total)return null;
 return Math.floor(progress.checked/progress.total*100);
}

// Same-tab, non-sensitive presentation marker. It is neither a worker receipt nor authority to activate.
export function rememberMerchantUpdate(storage:MarkerStorage,source:string,target:string,now=Date.now()):boolean{
 if(!buildId(source)||!buildId(target)||source===target||!Number.isFinite(now))return false;
 try{storage.setItem(key,JSON.stringify({source,target,createdAt:now} satisfies Marker));return true;}catch{return false;}
}
export function clearMerchantUpdateMarker(storage:MarkerStorage):void{try{storage.removeItem(key);}catch{/* Notes are optional. */}}
export function readMerchantUpdateMarker(storage:MarkerStorage,running:string,now=Date.now()):Marker|null{
 try{
  const raw=storage.getItem(key);if(!raw)return null;
  const marker:unknown=JSON.parse(raw);
  if(marker&&typeof marker==="object"){
   const m=marker as Partial<Marker>;
   if(buildId(m.source)&&buildId(m.target)&&m.source!==m.target&&m.target===running&&
     typeof m.createdAt==="number"&&Number.isFinite(m.createdAt)&&m.createdAt<=now&&now-m.createdAt<=markerLifetime)
      return {source:m.source,target:m.target,createdAt:m.createdAt};
  }
 }catch{/* No trustworthy presentation marker. */}
 clearMerchantUpdateMarker(storage);return null;
}
/** Called only after the running bundle and actual controlling root worker were checked. */
export function confirmMerchantUpdateMarker(storage:MarkerStorage,running:string,controller:string|null,now=Date.now()):boolean{
 const marker=readMerchantUpdateMarker(storage,running,now);
 clearMerchantUpdateMarker(storage);
 return !!marker&&controller===running;
}
