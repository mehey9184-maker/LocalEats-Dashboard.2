/** In-memory, synchronous gate between dashboard updates and business mutations.
 * The gate is coordination only, never order authorization or persisted state. */
let activeWork=0,updateLocked=false;
const listeners=new Set<()=>void>();
const notify=()=>{for(const listener of listeners)listener();};
export const subscribeMerchantCriticalWork=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export const merchantCriticalWorkActive=()=>activeWork>0;
export function beginMerchantCriticalWork(){
 if(updateLocked)throw Error("The dashboard is updating. Please wait before starting a new action.");
 activeWork++;notify();let finished=false;
 return()=>{if(!finished){finished=true;activeWork--;notify();}};
}
export async function trackMerchantCriticalWork<T>(operation:()=>Promise<T>):Promise<T>{
 const finish=beginMerchantCriticalWork();
 try{return await operation();}finally{finish();}
}
export function tryBeginMerchantUpdate(){
 if(updateLocked||merchantCriticalWorkActive())return null;
 updateLocked=true;let finished=false;
 return()=>{if(!finished){finished=true;updateLocked=false;notify();}};
}
/** Inspect opaque keys only. Never read or delete an unresolved command. */
export function merchantPickupRecoveryPending(uid:string|null|undefined,storage?:Pick<Storage,"length"|"key">){
 if(!uid)return true;
 try{
  const target=storage??sessionStorage,prefix="pickup-command:"+uid+":";
  const uncertain="localeats_merchant_uncertain_v1:";
  for(let i=0;i<target.length;i++){
   const key=target.key(i);
   if(key?.startsWith(prefix))return true;
   if(key?.startsWith(uncertain)){
    const rest=key.slice(uncertain.length),separator=rest.indexOf(":");
    if(separator<0)return true;
    try{const scope:unknown=JSON.parse(rest.slice(separator+1));if(!Array.isArray(scope)||scope.length!==2)return true;if(scope[0]===uid)return true;}catch{return true;}
   }
  }
  return false;
 }catch{return true;}
}
export type MerchantUpdateSafety={activeTab:string;critical:boolean;editing:boolean;recovering:boolean;kitchenMode:boolean;offline:boolean};
export function merchantUpdateBlockReason(state:MerchantUpdateSafety):string|null{
 if(state.recovering)return "Resolve any previous pickup action before updating.";
 if(state.critical)return "Finish the current shop or order action before updating.";
 if(state.kitchenMode)return "Leave kitchen mode before reopening the dashboard.";
 if(state.activeTab!=="dashboard"||state.editing)return "Finish editing, close open panels and return to Overview.";
 if(state.offline)return "Reconnect to update the dashboard.";
 return null;
}
