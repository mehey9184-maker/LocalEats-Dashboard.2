import {useState,useCallback,useEffect,useRef} from "react";
import {toast} from "sonner";
import {onAuthStateChanged} from "firebase/auth";
import {auth,requestNotificationPermissionAndGetToken} from "../lib/firebase";
import {beginPushRegistration,clearMerchantPush,confirmPushRegistration,reconcileMerchantPush,retryPushRevocations} from "../lib/merchantPushState";
import {MerchantApi} from "../services/MerchantApi";

export type RoleType="rider"|"client"|"merchant";
interface PushNotificationHook {
  pushEnabled:boolean;
  pushBusy:boolean;
  requestPushPermissions:(userId:string|undefined,role:RoleType)=>Promise<void>;
  disablePushNotifications:()=>Promise<void>;
  urlBase64ToUint8Array:(base64String:string)=>Uint8Array;
}
/**
 * Web push registration is a server-acknowledged, account-scoped state:
 * - permission granted does not imply server registration
 * - only a stored, previously acknowledged installation is auto-revalidated
 * - switching Firebase users invalidates prior UI status immediately
 * - disabling turns off browser display immediately and queues server cleanup
 * - no browser permission is requested in background or on a timer
 * The verified API orders inbox remains authoritative if FCM is unavailable.
 */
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

  const canUsePush=()=>typeof window!=="undefined" &&
    "Notification" in window && "serviceWorker" in navigator && Boolean(navigator.locks && window.caches) &&
    window.isSecureContext && Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY);

  const revalidate=useCallback(async(uid:string,epoch:number)=>{
    if(inFlight.current || !canUsePush())return;
    if(Notification.permission!=="granted"){
      setPushEnabled(false);
      return;
    }
    inFlight.current=true;
    const user=auth.currentUser;
    const isCurrent=()=>user?.uid===uid && auth.currentUser===user && sequence.current===epoch;
    try {
      const attempt=await beginPushRegistration(uid,false,isCurrent);
      if(!attempt)return;
      const token=await requestNotificationPermissionAndGetToken();
      if(!isCurrent())return;
      if(!token){setPushEnabled(false);return;}
      const confirmed=await confirmPushRegistration(attempt,isCurrent,
        canSend=>MerchantApi.registerPushDevice(attempt.installation,token,canSend));
      if(isCurrent())setPushEnabled(confirmed);
    }catch{
      if(sequence.current===epoch)setPushEnabled(false);
    }finally{inFlight.current=false;}
  },[]);

  useEffect(()=>{
    const unsubscribe=onAuthStateChanged(auth,user=>{
      if(user!==auth.currentUser)return;
      const epoch=++sequence.current;
      setPushEnabled(false);
      const uid=user?.uid;
      void Promise.resolve(reconcileMerchantPush(uid,()=>user===auth.currentUser)).then(()=>{
        if(uid && user===auth.currentUser){
          void retryPushRevocations(uid,id=>MerchantApi.revokePushDevice(id,uid)).catch(()=>{});
          void revalidate(uid,epoch);
        }
      }).catch(()=>{});
    });
    // Foreground recovery rechecks existing consent/token after long periods
    // offline; it never silently opts-in an unregistered account.
    const refresh=()=>{
      const uid=auth.currentUser?.uid;
      if(uid && document.visibilityState==="visible"){
        void retryPushRevocations(uid,id=>MerchantApi.revokePushDevice(id,uid)).catch(()=>{});
        void revalidate(uid,sequence.current);
      }
    };
    window.addEventListener("focus",refresh);
    window.addEventListener("online",refresh);
    document.addEventListener("visibilitychange",refresh);
    return()=>{
      ++sequence.current;
      unsubscribe();
      window.removeEventListener("focus",refresh);
      window.removeEventListener("online",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[revalidate]);

  const requestPushPermissions=useCallback(async(
    userId:string|undefined,role:RoleType
  )=>{
    if(inFlight.current)return;
    if(role!=="merchant"){
      toast.info("Background pickup push is only available to verified shop owners in this pilot.");
      return;
    }
    if(!userId || userId!==auth.currentUser?.uid){
      toast.error("Sign in to your verified merchant account before enabling notifications.");
      return;
    }
    if(!canUsePush()){
      toast.error("This browser or LocalEats Web Push configuration is unavailable. Keep Orders open.");
      return;
    }
    inFlight.current=true;
    setPushBusy(true);
    setPushEnabled(false);
    const epoch=sequence.current;
    const user=auth.currentUser;
    const isCurrent=()=>auth.currentUser===user && sequence.current===epoch;
    try{
      const attempt=await beginPushRegistration(userId,true,isCurrent);
      if(!attempt)return;
      const token=await requestNotificationPermissionAndGetToken();
      if(!isCurrent())return;
      if(!token){
        toast.error("Browser notification permission or device registration failed. Orders still refresh in-app.");
        return;
      }
      const saved=await confirmPushRegistration(attempt,isCurrent,
        canSend=>MerchantApi.registerPushDevice(attempt.installation,token,canSend));
      if(!isCurrent())return;
      if(!saved){
        toast.error("LocalEats could not confirm this device. Orders still refresh in-app.");
        return;
      }
      setPushEnabled(true);
      toast.success("Merchant device registered. Browser delivery still depends on network and system permissions.");
    }catch{
      toast.error("Could not register this device. Keep Orders open for verified updates.");
    }finally{
      inFlight.current=false;
      setPushBusy(false);
    }
  },[]);

  const disablePushNotifications=useCallback(async()=>{
    if(inFlight.current)return;
    const uid=auth.currentUser?.uid;
    if(!uid){setPushEnabled(false);return;}
    inFlight.current=true;
    setPushBusy(true);
    const epoch=++sequence.current;
    try{
      await clearMerchantPush(uid);
      if(auth.currentUser?.uid!==uid || sequence.current!==epoch)return;
      setPushEnabled(false);
      void retryPushRevocations(uid,id=>MerchantApi.revokePushDevice(id,uid)).catch(()=>{});
      if(auth.currentUser?.uid===uid && sequence.current===epoch)
        toast.success("Push notifications turned off on this browser.");
    }catch{
      toast.error("Could not turn off push on this browser. Please retry.");
    }finally{
      inFlight.current=false;
      setPushBusy(false);
    }
  },[]);

  return {pushEnabled,pushBusy,requestPushPermissions,disablePushNotifications,urlBase64ToUint8Array};
};
