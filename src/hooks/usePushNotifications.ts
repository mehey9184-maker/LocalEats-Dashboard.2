import {useState,useCallback,useEffect,useRef} from "react";
import {toast} from "sonner";
import {onAuthStateChanged,type User} from "firebase/auth";
import {auth,requestNotificationPermissionAndGetToken} from "../lib/firebase";
import {MerchantApi} from "../services/MerchantApi";
import {
 merchantPushSession, merchantPushIntentGeneration, retireMerchantDevice,
 closeUnboundMerchantNotices, isMerchantPushScopeLocallyBlocked, VALID_INSTALLATION, MERCHANT_PUSH_INSTALL_PREFIX,
 type MerchantPushScope,
} from "../services/merchantPushSession";

export type RoleType="rider"|"client"|"merchant";
interface PushNotificationHook {
 pushEnabled:boolean;
 pushBusy:boolean;
 requestPushPermissions:(userId:string|undefined,role:RoleType)=>Promise<void>;
 disablePushNotifications:()=>Promise<void>;
 urlBase64ToUint8Array:(base64String:string)=>Uint8Array;
}
const installationKey=(uid:string)=>MERCHANT_PUSH_INSTALL_PREFIX+uid;
export function merchantPushScope(user:User|null):MerchantPushScope|null {
 const sessionId=user?.metadata.lastSignInTime||user?.metadata.creationTime;
 return user&&sessionId?{uid:user.uid,sessionId}:null;
}
const canUsePush=()=>typeof window!=="undefined" &&
 "Notification" in window && "serviceWorker" in navigator &&
 window.isSecureContext && Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY)&&
 Boolean(navigator.locks&&window.caches);

const timedRevoke=async(id:string)=>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([MerchantApi.revokePushDevice(id),new Promise<false>(resolve=>{timer=setTimeout(()=>resolve(false),1200);})]);}
 finally{if(timer!==undefined)clearTimeout(timer);}
};
/** Retired IDs are retried only using their original authenticated owner. */
export async function retryMerchantPushRevocations(uid:string,alive:()=>boolean){
 if(!navigator.onLine||auth.currentUser?.uid!==uid||!alive())return;
 const retired=(await merchantPushSession.retiredFor(uid)).slice(0,5);
 for(const id of retired){
  if(!alive()||auth.currentUser?.uid!==uid)return;
  if(await timedRevoke(id))await merchantPushSession.forgetRetired(uid,id);
 }
}

/** Local consent is durable and fenced independently of server availability. */
export const usePushNotifications=(initialState=false):PushNotificationHook=>{
 const [pushEnabled,setPushEnabled]=useState(initialState);
 const [pushBusy,setPushBusy]=useState(false);
 const sequence=useRef(0);
 const inFlight=useRef(false);

 const urlBase64ToUint8Array=useCallback((base64String:string):Uint8Array=>{
  const padding="=".repeat((4-base64String.length%4)%4);
  const raw=window.atob((base64String+padding).replace(/-/g,"+").replace(/_/g,"/"));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
 },[]);

 const revalidate=useCallback(async(uid:string,epoch:number)=>{
  if(inFlight.current || !canUsePush())return;
  const user=auth.currentUser,scope=merchantPushScope(user);
  const generation=merchantPushIntentGeneration();
  const alive=()=>auth.currentUser===user&&user?.uid===uid&&sequence.current===epoch&&merchantPushIntentGeneration()===generation&&!!scope&&!isMerchantPushScopeLocallyBlocked(scope);
  if(!scope||!alive())return;
  inFlight.current=true;
  let candidate:Awaited<ReturnType<typeof merchantPushSession.begin>>=null;
  let existing:string|null=null;
  try{
   await retryMerchantPushRevocations(uid,alive);
   if(!alive())return;
   if(Notification.permission!=="granted"){
    await retireMerchantDevice(scope,false);
    setPushEnabled(false);
    return;
   }
   existing=localStorage.getItem(installationKey(uid));
   if(!existing || !VALID_INSTALLATION.test(existing))return;
   candidate=await merchantPushSession.begin(scope,false,existing,alive);
   if(!candidate){if(alive())setPushEnabled(false);return;}
   const token=await requestNotificationPermissionAndGetToken();
   if(!alive())return;
   if(!token){setPushEnabled(false);if(candidate.installation!==existing)await merchantPushSession.retireCandidate(candidate);return;}
   const proposed=candidate;
   const confirmed=await MerchantApi.registerPushDevice(proposed.installation,token,()=>merchantPushSession.reserved(proposed,alive));
   if(alive()){
    const enabled=confirmed&&await merchantPushSession.activate(candidate,alive);
    if(alive())setPushEnabled(enabled);
    if(!enabled&&candidate.installation!==existing)await merchantPushSession.retireCandidate(candidate);
   }
  }catch{
   if(alive())setPushEnabled(false);
   if(candidate&&candidate.installation!==existing)await merchantPushSession.retireCandidate(candidate).catch(()=>{});
  }finally{
   // A sign-out DELETE may have completed before the pending PUT settled.
   // Keep the old generation queued for another owner-scoped revocation.
   if(candidate&&!alive())await merchantPushSession.retireCandidate(candidate).catch(()=>{});
   inFlight.current=false;
  }
 },[]);

 useEffect(()=>{
  const unsubscribe=onAuthStateChanged(auth,user=>{
   const epoch=++sequence.current;
   setPushEnabled(false);
   const alive=()=>auth.currentUser===user&&sequence.current===epoch;
   const candidateScope=merchantPushScope(user);
   const scope=candidateScope&&!isMerchantPushScopeLocallyBlocked(candidateScope)?candidateScope:null;
   if(!navigator.locks||!window.caches)return;
   void merchantPushSession.reconcile(scope,alive)
    .then(async reconciled=>{
     if(!alive()||!reconciled)return;
     await closeUnboundMerchantNotices(scope);
     if(scope&&alive())void revalidate(scope.uid,epoch);
    }).catch(()=>{});
  });
  // Foreground/offline recovery never silently opts-in an unregistered account.
  const refresh=()=>{
   const uid=auth.currentUser?.uid;
   if(uid&&document.visibilityState==="visible")void revalidate(uid,sequence.current);
  };
  const onStorage=(event:StorageEvent)=>{
   if(event.key===null||event.key===installationKey(auth.currentUser?.uid??"")){
    if(!event.newValue)setPushEnabled(false);
    else refresh();
   }
  };
  window.addEventListener("focus",refresh);
  window.addEventListener("online",refresh);
  window.addEventListener("storage",onStorage);
  document.addEventListener("visibilitychange",refresh);
  return()=>{
   ++sequence.current;
   unsubscribe();
   window.removeEventListener("focus",refresh);
   window.removeEventListener("online",refresh);
   window.removeEventListener("storage",onStorage);
   document.removeEventListener("visibilitychange",refresh);
  };
 },[revalidate]);

 const requestPushPermissions=useCallback(async(userId:string|undefined,role:RoleType)=>{
  if(inFlight.current)return;
  if(role!=="merchant"){
   toast.info("Background pickup push is only available to verified shop owners in this pilot.");return;
  }
  const user=auth.currentUser,scope=merchantPushScope(user);
  if(!scope||!userId||userId!==user?.uid){
   toast.error("Sign in to your verified merchant account before enabling notifications.");return;
  }
  if(!canUsePush()){
   toast.error("Private device notifications are unavailable in this browser. Keep Orders open.");return;
  }
  inFlight.current=true;setPushBusy(true);setPushEnabled(false);
  const epoch=sequence.current,generation=merchantPushIntentGeneration();
  const alive=()=>auth.currentUser===user&&sequence.current===epoch&&merchantPushIntentGeneration()===generation&&!!scope&&!isMerchantPushScopeLocallyBlocked(scope);
  let candidate:Awaited<ReturnType<typeof merchantPushSession.begin>>=null;
  let enabled=false;
  try{
   const token=await requestNotificationPermissionAndGetToken();
   if(!alive())return;
   if(!token){
    toast.error("Browser notification permission or device registration failed. Orders still refresh in-app.");return;
   }
   const previous=localStorage.getItem(installationKey(userId));
   candidate=await merchantPushSession.begin(scope,true,previous,alive);
   if(!candidate||!alive())return;
   const installation=candidate.installation;
   const proposed=candidate;
   const saved=await MerchantApi.registerPushDevice(installation,token,()=>merchantPushSession.reserved(proposed,alive));
   if(!alive())return;
   if(!saved||!await merchantPushSession.activate(candidate,alive)){
    toast.error("LocalEats could not confirm this device. Orders still refresh in-app.");return;
   }
   if(!alive())return;
   enabled=true;
   setPushEnabled(true);
   toast.success("Merchant device registered. Browser delivery still depends on network and system permissions.");
   void retryMerchantPushRevocations(userId,alive).catch(()=>{});
  }catch{
   if(alive())toast.error("Could not register this device. Keep Orders open for verified updates.");
  }finally{
   if(!enabled&&candidate)await merchantPushSession.retireCandidate(candidate).catch(()=>{});
   inFlight.current=false;setPushBusy(false);
  }
 },[]);

 const disablePushNotifications=useCallback(async()=>{
  if(inFlight.current)return;
  const user=auth.currentUser,scope=merchantPushScope(user);
  if(!scope){setPushEnabled(false);return;}
  inFlight.current=true;setPushBusy(true);
  try{
   const installation=localStorage.getItem(installationKey(scope.uid));
   // Always stop local display first, even while offline. The server revoke
   // remains recorded separately until it can be acknowledged.
   await retireMerchantDevice(scope,false,installation);
   setPushEnabled(false);
   const revoked=installation&&VALID_INSTALLATION.test(installation)
    ? await MerchantApi.unregisterPushDevice(installation):true;
   if(revoked&&installation)await merchantPushSession.forgetRetired(scope.uid,installation);
   if(auth.currentUser!==user)return;
   if(!revoked){
    toast.info("Device alerts are stopped. Server removal will retry when connected.");return;
   }
   toast.success("LocalEats push notifications disabled for this merchant device.");
  }catch{
   toast.error("Could not securely disable the device. Check browser storage and retry.");
  }finally{inFlight.current=false;setPushBusy(false);}
 },[]);

 return {pushEnabled,pushBusy,requestPushPermissions,disablePushNotifications,urlBase64ToUint8Array};
};
