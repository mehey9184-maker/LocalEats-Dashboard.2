/**
 * Device privacy boundary, shared with the FCM worker through CacheStorage
 * and Web Locks. Browser permission alone is NOT authorization to reveal an
 * account-bound notification. Each explicit session registration owns a
 * fresh random installation ID; the server echoes it only to that device.
 */
export const MERCHANT_PUSH_CACHE="localeats-merchant-push-session-v1";
export const MERCHANT_PUSH_PATH="/__localeats-merchant-push-session";
export const MERCHANT_PUSH_LOCK="localeats-merchant-push-session-v1";
export const MERCHANT_PUSH_INSTALL_PREFIX="localeats-merchant-push-installation:";
export const VALID_INSTALLATION=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface MerchantPushScope { uid:string; sessionId:string }
interface Binding extends MerchantPushScope { installation:string }
interface Current extends Binding { phase:"pending"|"active" }
interface Retired { uid:string; installation:string }
interface State { current:Current|null; blocked:MerchantPushScope[]; retired:Retired[] }
interface Mutation<T> { next?:State; value:T }
interface Dependencies {
 mutate:<T>(fn:(state:State|undefined)=>Mutation<T>)=>Promise<T>;
 uuid:()=>string;
 clearConsent:(uid:string)=>void;
 saveConsent:(uid:string,installation:string)=>void;
}
const empty=():State=>({current:null,blocked:[],retired:[]});
const validScope=(s:MerchantPushScope)=>Boolean(s.uid&&s.sessionId);
const sameScope=(a:MerchantPushScope|null|undefined,b:MerchantPushScope|null|undefined)=>
 !!a&&!!b&&a.uid===b.uid&&a.sessionId===b.sessionId;
const matches=(a:Current|null,b:Binding)=>sameScope(a,b)&&a?.installation===b.installation;
const binding=(a:Current):Binding=>({uid:a.uid,sessionId:a.sessionId,installation:a.installation});
function rememberRetired(s:State,uid:string,installation:string){
 if(VALID_INSTALLATION.test(installation)&&!s.retired.some(v=>v.uid===uid&&v.installation===installation))
  s.retired.push({uid,installation});
 // Bounded recovery metadata. Dropped historical entries cannot reactivate
 // local alerts; the random binding must still match the active generation.
 if(s.retired.length>64)s.retired=s.retired.slice(-64);
}
function block(s:State,scope:MerchantPushScope){
 if(!s.blocked.some(v=>sameScope(v,scope)))s.blocked.push({uid:scope.uid,sessionId:scope.sessionId});
 if(s.blocked.length>32)s.blocked=s.blocked.slice(-32);
}
export function createMerchantPushSession(deps:Dependencies){
 const retireCurrent=(s:State,shouldBlock:boolean)=>{
  if(!s.current)return;
  const current=s.current;
  if(shouldBlock)block(s,current);
  rememberRetired(s,current.uid,current.installation);
  s.current=null;
  deps.clearConsent(current.uid);
 };
 return {
  /** Account changed or initial signed-out hydration: never carry scope over. */
  reconcile:(scope:MerchantPushScope|null,alive:()=>boolean)=>deps.mutate(raw=>{
   if(!alive())return {value:false};
   const state=raw??empty();
   if(state.current&&!sameScope(state.current,scope)){retireCurrent(state,true);return {next:state,value:true};}
   if(!raw&&!scope)return {next:state,value:true};
   return {value:true};
  }),
  /** Reserve an ID before network I/O; no push is visible until confirmed. */
  begin:(scope:MerchantPushScope,explicit:boolean,previous:string|null,alive:()=>boolean)=>deps.mutate(raw=>{
   if(!alive()||!validScope(scope))return {value:null};
   const state=raw??empty();
   if(state.blocked.some(v=>sameScope(v,scope)))return {value:null};
   if(state.current&&!sameScope(state.current,scope))retireCurrent(state,true);
   if(!explicit){
    if(state.current&&sameScope(state.current,scope)&&state.current.phase==="active"&&state.current.installation===previous)
     return {value:binding(state.current)};
    // One-time upgrade of a previously acknowledged device. Never reuse its
    // old installation because previously queued pushes may still arrive.
    if(raw||!previous||!VALID_INSTALLATION.test(previous))return {next:state,value:null};
   }
   if(previous)rememberRetired(state,scope.uid,previous);
   retireCurrent(state,false);
   deps.clearConsent(scope.uid);
   const installation=deps.uuid();
   if(!VALID_INSTALLATION.test(installation))return {next:state,value:null};
   const candidate={...scope,installation};
   state.current={...candidate,phase:"pending"};
   return {next:state,value:candidate};
  }),
  reserved:(candidate:Binding,alive:()=>boolean)=>deps.mutate(raw=>({
   value:Boolean(alive()&&raw&&matches(raw.current,candidate)&&!raw.blocked.some(v=>sameScope(v,candidate)))
  })),
  /** Late registration acknowledgements cannot revive retired bindings. */
  activate:(candidate:Binding,alive:()=>boolean)=>deps.mutate(raw=>{
   if(!raw||!alive()||!matches(raw.current,candidate)||raw.blocked.some(v=>sameScope(v,candidate)))
    return {value:false};
   deps.saveConsent(candidate.uid,candidate.installation);
   raw.current={...candidate,phase:"active"};
   return {next:raw,value:true};
  }),
  retire:(scope:MerchantPushScope|null,signedOut:boolean,legacyInstallation?:string|null)=>deps.mutate(raw=>{
   const state=raw??empty();
   if(scope){
    if(signedOut)block(state,scope);
    // A stale tab must not erase a new login of the same merchant.
    if(!state.current||state.current.uid!==scope.uid||sameScope(state.current,scope)){
     if(legacyInstallation)rememberRetired(state,scope.uid,legacyInstallation);
     deps.clearConsent(scope.uid);
    }
   }
   if(state.current&&(!scope||sameScope(state.current,scope)))retireCurrent(state,signedOut);
   return {next:state,value:true};
  }),
  retireCandidate:(candidate:Binding)=>deps.mutate(raw=>{
   const state=raw??empty();
   if(matches(state.current,candidate))retireCurrent(state,false);
   else rememberRetired(state,candidate.uid,candidate.installation);
   return {next:state,value:true};
  }),
  allowed:(uid:string,installation:string|undefined)=>deps.mutate(raw=>({
   value:Boolean(installation&&VALID_INSTALLATION.test(installation)&&raw?.current?.phase==="active"&&
    raw.current.uid===uid&&raw.current.installation===installation)
  })),
  retiredFor:(uid:string)=>deps.mutate(raw=>({value:(raw?.retired??[]).filter(v=>v.uid===uid).map(v=>v.installation)})),
  forgetRetired:(uid:string,installation:string)=>deps.mutate(raw=>{
   if(!raw)return {value:false};
   raw.retired=raw.retired.filter(v=>v.uid!==uid||v.installation!==installation);
   return {next:raw,value:true};
  })
 };
}
async function browserMutation<T>(fn:(state:State|undefined)=>Mutation<T>):Promise<T>{
 // Unsupported/broken browser storage or locking fails closed. Orders still
 // refresh through the verified API; no permission request in the background.
 if(!navigator.locks||!window.caches)throw Error("Private device notifications unavailable");
 return navigator.locks.request(MERCHANT_PUSH_LOCK,async()=>{
  const cache=await caches.open(MERCHANT_PUSH_CACHE);
  const key=new URL(MERCHANT_PUSH_PATH,location.origin);
  const response=await cache.match(key);
  const parsed=response?await response.json() as State:undefined;
  if(parsed&&(!Array.isArray(parsed.retired)||!Array.isArray(parsed.blocked)||
   !("current" in parsed)))throw Error("Invalid private notification state");
  const update=fn(parsed);
  if(update.next)await cache.put(key,new Response(JSON.stringify(update.next),{headers:{"Content-Type":"application/json"}}));
  return update.value;
 });
}
export const merchantPushSession=createMerchantPushSession({
 mutate:browserMutation,
 uuid:()=>crypto.randomUUID(),
 clearConsent:uid=>{try{localStorage.removeItem(MERCHANT_PUSH_INSTALL_PREFIX+uid);}catch{/* Durable tombstone remains authoritative. */}},
 saveConsent:(uid,installation)=>localStorage.setItem(MERCHANT_PUSH_INSTALL_PREFIX+uid,installation),
});
// Immediate cross-tab sign-out intent (defense-in-depth for the local
// storage failure fallback). The durable worker gate remains authoritative.
const blockedSessionKey=(uid:string)=>"localeats-merchant-push-blocked-session:"+uid;
export function isMerchantPushScopeLocallyBlocked(scope:MerchantPushScope){
 try{return localStorage.getItem(blockedSessionKey(scope.uid))===scope.sessionId;}catch{return false;}
}
let localGeneration=0;
export const merchantPushIntentGeneration=()=>localGeneration;
export function invalidateMerchantPushIntent(){localGeneration++;}
/** Retire first, then best-effort dismiss all notifications from retired generation. */
export async function retireMerchantDevice(scope:MerchantPushScope|null,signedOut:boolean,legacyInstallation?:string|null){
 invalidateMerchantPushIntent();
 if(signedOut&&scope)try{localStorage.setItem(blockedSessionKey(scope.uid),scope.sessionId);}catch{/* Worker CacheStorage gate is still written below. */}
 try{
  await merchantPushSession.retire(scope,signedOut,legacyInstallation);
 }catch(error){
  // No dedicated worker means no system alert can reach this device.
  // If the durable state cannot be changed and a worker exists, do not
  // silently claim a privacy guarantee: remove its browser subscription.
  const registration=await navigator.serviceWorker?.getRegistration("/firebase-cloud-messaging-push-scope/");
  if(registration){
   const subscription=await registration.pushManager.getSubscription();
   if(subscription&&!await subscription.unsubscribe()&&await registration.pushManager.getSubscription())throw error;
   for(const notice of await registration.getNotifications())notice.close();
   if(!await registration.unregister()&&await navigator.serviceWorker.getRegistration("/firebase-cloud-messaging-push-scope/"))throw error;
  }
  if(scope)try{localStorage.removeItem(MERCHANT_PUSH_INSTALL_PREFIX+scope.uid);}catch{/* Unsupported storage; worker has no subscription. */}
 }
 await closeUnboundMerchantNotices(scope);
}
export async function closeUnboundMerchantNotices(scope:MerchantPushScope|null){
 try{
  const registration=await navigator.serviceWorker?.getRegistration("/firebase-cloud-messaging-push-scope/");
  if(registration){
   for(const notice of await registration.getNotifications()){
    const id=notice.data?.installation_id;
    if(!id||!scope||!await merchantPushSession.allowed(scope.uid,id))notice.close();
   }
  }
 }catch{/* Cache tombstone prevents all subsequent unbound notifications. */}
}
