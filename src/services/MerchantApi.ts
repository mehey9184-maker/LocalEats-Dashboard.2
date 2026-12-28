import {beginMerchantCriticalWork} from "../utils/merchantUpdateGuard";
import {merchantRequestDeadline,retryTransientShopRead} from "./merchantRequestDeadline";
import {createMerchantPickupRecovery} from "./merchantPickupRecovery";
import {validateMerchantMenu} from "./merchantMenuPolicy";
import {createMenuReadCache,verifiedMenuRevision} from "./menuReadCache";
import {createReadBackoff} from "./readBackoff";
import {auth} from "../lib/firebase";
import type {MenuItem} from "../types";
import {mapApiOrder,requireOwnedShop,pickupCommand,pickupMutationsDisabled,pickupOrderingEnabled,type PickupAction} from "./merchantPickupPolicy";
import { getApiAuthHeaders } from "../lib/apiAuth";

export type VerifiedMerchantShop = {
  id: string | number;
  owner_id: string;
  name?: string;
  is_active?: boolean;
  [key: string]: unknown;
};

export type MerchantShopCreateInput = {
  name: string;
  category: string;
  description: string;
  phone: string;
  location: string;
  latitude: number;
  longitude: number;
  opening_time: string;
  closing_time: string;
  logo_url: string;
  story: string;
};

type MerchantApiResponse = {
  shop?: VerifiedMerchantShop;
  order?: Record<string, unknown>;
  orders?: Record<string, unknown>[];
  error?: string;
  [key: string]: unknown;
};

const menuCache=createMenuReadCache<MenuItem[]>({
 storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},
 validate:(value,scope)=>{if(!Array.isArray(value))throw Error("Invalid menu cache.");return validateMerchantMenu(value,JSON.parse(scope)[1]) as unknown as MenuItem[];},
});
let menuProof:{uid:string;shop:VerifiedMerchantShop;time:number}|null=null;
let proofGeneration=0;
let pendingShopRead:{uid:string;generation:number;task:Promise<VerifiedMerchantShop|null>}|null=null;
const invalidateMerchantReadSession=()=>{proofGeneration++;menuProof=null;pendingShopRead=null;menuCache.invalidate();};
// Keep an unresolved write scoped to its original actor and shop. Reads, never
// automatic mutation replays, can establish a newer authoritative state.
type MenuGuard={itemId:string;operation:"create"|"update"|"photo";fields:string[];fingerprint:string};
const uncertainMenu=new Map<string,MenuGuard>();
const uncertainAvailability=new Map<string,number>();
const activeWrites=new Set<string>();
const definiteRejection=(status:number)=>[400,401,403,404,409,422,429].includes(status);
const sessionCurrent=(uid:string,generation:number)=>()=>auth.currentUser?.uid===uid&&proofGeneration===generation;
const scopeKey=(uid:string,shopId:string|number)=>JSON.stringify([uid,String(shopId)]);
const recoveryKey=(kind:string,scope:string)=>"localeats_merchant_uncertain_v1:"+kind+":"+scope;
function savedGuard<T>(kind:string,scope:string,memory:Map<string,T>):T|undefined{
 if(memory.has(scope))return memory.get(scope);
 try{const raw=sessionStorage.getItem(recoveryKey(kind,scope));if(raw===null)return undefined;const value=JSON.parse(raw) as T;memory.set(scope,value);return value;}
 catch{throw new MerchantApiError("Previous changes cannot be checked in this browser. Enable session storage and refresh.");}
}
function reserveGuard<T>(kind:string,scope:string,memory:Map<string,T>,value:T){
 const key=recoveryKey(kind,scope),raw=JSON.stringify(value);
 try{sessionStorage.setItem(key,raw);if(sessionStorage.getItem(key)!==raw)throw Error("Not saved");}
 catch{throw new MerchantApiError("Recovery could not be saved. No change was sent. Enable session storage.");}
 memory.set(scope,value);
}
function clearGuard<T>(kind:string,scope:string,memory:Map<string,T>){
 try{sessionStorage.removeItem(recoveryKey(kind,scope));memory.delete(scope);}catch{/* keep the guard if its durable marker cannot be removed */}
}
async function menuFingerprint(fields:string[],data:Record<string,unknown>):Promise<string>{
 const bytes=new TextEncoder().encode(JSON.stringify(fields.map(field=>[field,data[field]??null])));
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
}
let observedMenuUid:string|null|undefined;
auth.beforeAuthStateChanged?.(()=>{if(auth.currentUser?.uid)invalidateMerchantReadSession();});
auth.onAuthStateChanged?.(user=>{
 const uid=user?.uid??null;
 if(observedMenuUid!==undefined&&uid!==observedMenuUid)invalidateMerchantReadSession();
 observedMenuUid=uid;
});

export class MerchantApiError extends Error {
  status: number | null;
  code?: string;
  expectedRevision?: number;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "MerchantApiError";
    this.status = status;
  }
}

const getApiUrl = (): string => {
  const apiUrl = import.meta.env.VITE_LOCALEATS_API_URL;
  if (!apiUrl) {
    throw new MerchantApiError("LocalEats merchant service is not configured.");
  }
  return apiUrl;
};

const readJsonResponse = async (response: Response): Promise<MerchantApiResponse> => {
  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    throw new MerchantApiError("LocalEats merchant service returned an invalid response.", response.status);
  }

  try {
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new MerchantApiError("LocalEats merchant service returned an unexpected JSON response.", response.status);
    }
    return data as MerchantApiResponse;
  } catch (error) {
    if (error instanceof MerchantApiError) throw error;
    throw new MerchantApiError("LocalEats merchant service returned invalid JSON.", response.status);
  }
};

const pickupRecovery=createMerchantPickupRecovery({
 identity:()=>auth.currentUser?.uid,enabled:pickupOrderingEnabled,mapOrder:mapApiOrder,
 storage:{getItem:key=>sessionStorage.getItem(key),setItem:(key,value)=>sessionStorage.setItem(key,value),removeItem:key=>sessionStorage.removeItem(key)},
 transport:async(order,command,signal,uid)=>{
  const headers=await getApiAuthHeaders();
  if(signal.aborted || auth.currentUser?.uid!==uid)throw new MerchantApiError("Your session changed or the action timed out. Retry previous action.");
  const response=await fetch(`${getApiUrl()}/api/v1/merchant/orders/${encodeURIComponent(String(order.id))}/${command.path}`,{method:"POST",headers,body:JSON.stringify(command.body),signal});
  return {status:response.status,data:await readJsonResponse(response)};
 },
});

const merchantReadBackoff=createReadBackoff();
function checkReadBackoff(scope:string){if(merchantReadBackoff.remaining(scope)>0)throw new MerchantApiError("Too many requests. Please try again later.",429);}
function observeReadBackoff(scope:string,response:Response){merchantReadBackoff.observe(scope,response.status,response.headers?.get("Retry-After")??null);}

export class MerchantApi {
  /** Revoke only this authenticated merchant's device. Never delete another shop's token. */
  static async revokePushDevice(installationId:string):Promise<boolean> {
    const user=auth.currentUser,uid=user?.uid;
    if(!uid || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(installationId))return false;
    try{
      const headers=await getApiAuthHeaders();
      if(auth.currentUser!==user)return false;
      const response=await fetch(`${getApiUrl()}/api/v1/push-subscriptions/${encodeURIComponent(installationId)}`,{
        method:"DELETE",headers
      });
      const data=await readJsonResponse(response);
      return auth.currentUser===user && response.ok && data.success===true;
    }catch{return false;}
  }

  /** Register a verified merchant's FCM device with the protected pickup API.
   * A browser's permission alone does not mean FCM can reach this merchant.
   */
  static async registerPushDevice(installationId:string,fcmToken:string,stillValid:()=>boolean|Promise<boolean>=()=>true):Promise<boolean> {
    const uid=auth.currentUser?.uid;
    if(!uid || !/^[0-9a-f-]{36}$/i.test(installationId) ||
       typeof fcmToken!=="string" || fcmToken.length<20) return false;
    const shop=await this.getMerchantShop();
    if(!shop || String(shop.owner_id)!==uid || auth.currentUser?.uid!==uid || !await stillValid()) return false;
    try {
      const headers=await getApiAuthHeaders();
      if(!await stillValid()||auth.currentUser?.uid!==uid)return false;
      const response=await fetch(`${getApiUrl()}/api/v1/push-subscriptions/${encodeURIComponent(installationId)}`,{
        method:"PUT",headers,
        body:JSON.stringify({fcm_token:fcmToken,permission_granted:true}),
      });
      const data=await readJsonResponse(response);
      return auth.currentUser?.uid===uid && response.ok && data.success===true;
    }catch{return false;}
  }
  /** Revoke the current browser installation at the authenticated server.
   * Do not claim notifications are disabled until the API acknowledges.
   */
  static async unregisterPushDevice(installationId:string):Promise<boolean> {
    const user=auth.currentUser,uid=user?.uid;
    if(!uid || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(installationId))return false;
    try {
      const headers=await getApiAuthHeaders();
      if(auth.currentUser!==user)return false;
      const response=await fetch(`${getApiUrl()}/api/v1/push-subscriptions/${encodeURIComponent(installationId)}`,{
        method:"DELETE",headers,
      });
      const data=await readJsonResponse(response);
      return auth.currentUser===user && response.ok && data.success===true;
    }catch{return false;}
  }
  /**
   * Send a single explicit test to this merchant's registered browser.
   * Firebase acceptance is NOT proof of Windows/background delivery.
   * The server never returns an FCM token or invents an order.
   */
  static async sendTestPushNotification(installationId:string):Promise<void>{
    const uid=auth.currentUser?.uid;
    if(!uid || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(installationId)){
      throw new MerchantApiError("Sign in and register this device before testing notifications.");
    }
    const response=await fetch(`${getApiUrl()}/api/v1/push-subscriptions/${encodeURIComponent(installationId)}/test`,{
      method:"POST",
      headers:await getApiAuthHeaders(),
      body:"{}"
    });
    const data=await readJsonResponse(response);
    if(auth.currentUser?.uid!==uid)throw new MerchantApiError("Account changed. Test result discarded.");
    if(response.status!==202 || data.success!==true || data.code!=="FCM_ACCEPTED_NOT_DEVICE_DELIVERED"){
      const msg=response.status===429 ? "Please try again after one minute."
        : response.status===404 ? "Device registration was not found. Turn push off and on again."
        : response.status===403 ? "Only an approved merchant can test this device."
        : "Firebase could not accept the test notification. Try again.";
      const error=new MerchantApiError(msg,response.status);
      error.code=typeof data.code==="string"?data.code:undefined;
      throw error;
    }
  }
  static async setAvailability(shopId:string|number,open:boolean,confirmOutsideHours=false,expectedRevision?:number):Promise<VerifiedMerchantShop> {
    const finish=beginMerchantCriticalWork();
    try{
    const uid=auth.currentUser?.uid,generation=proofGeneration;
    if(!uid)throw new MerchantApiError("Sign in to verify shop availability.");
    const current=sessionCurrent(uid,generation),scope=scopeKey(uid,shopId),lock="availability:"+scope;
    if(activeWrites.has(lock))throw new MerchantApiError("Availability is already being checked.");
    const unresolvedAtStart=savedGuard("availability",scope,uncertainAvailability);
    activeWrites.add(lock);
    let sent=false,definite=false,revision=-1;
    try{
      return await merchantRequestDeadline(async(signal,check)=>{
        const shop=await this.getMerchantShop();check();
        if(!shop||String(shop.id)!==String(shopId))throw new MerchantApiError("Shop ownership could not be verified.");
        const previous=unresolvedAtStart;
        if(previous!==undefined){
          if(Number(shop.availability_revision)>previous)clearGuard("availability",scope,uncertainAvailability);
          if(current())window.dispatchEvent(new CustomEvent("localeats:availability-reconciled",{detail:shop}));
          throw new MerchantApiError("Previous availability change was not confirmed. Review the refreshed shop status before trying again.");
        }
        revision=expectedRevision ?? Number(shop.availability_revision);
        if(!Number.isSafeInteger(revision)||revision<0)throw new MerchantApiError("Availability schema is not activated yet.");
        const headers=await getApiAuthHeaders();check();reserveGuard("availability",scope,uncertainAvailability,revision);sent=true;
        const response=await fetch(`${getApiUrl()}/api/v1/merchant/shop/availability`,{method:"PATCH",headers,signal,body:JSON.stringify({shop_id:String(shopId),open,confirm_outside_hours:confirmOutsideHours,expected_revision:revision})});
        const data=await readJsonResponse(response);check();
        if(!response.ok||data.success!==true){
          definite=definiteRejection(response.status);
          const error=new MerchantApiError(typeof data.error==="string"?data.error:"Availability was not saved.",response.status);
          error.code=typeof data.code==="string"?data.code:undefined;error.expectedRevision=revision;throw error;
        }
        if(!data.shop||String(data.shop.id)!==String(shopId)||typeof data.shop.is_active!=="boolean")throw new MerchantApiError("Availability persistence was not confirmed.");
        requireOwnedShop(data.shop,uid);
        clearGuard("availability",scope,uncertainAvailability);
        return data.shop;
      },current);
    }catch(error){
      if(sent&&!definite){if(current()){activeWrites.delete(lock);window.dispatchEvent(new Event("localeats:availability-uncertain"));}throw new MerchantApiError("Availability change unconfirmed. Check the current shop status before trying again.");}
      if(sent&&definite)clearGuard("availability",scope,uncertainAvailability);
      throw error;
    }finally{activeWrites.delete(lock);}
    }finally{finish();}
  }

  static async getMenuItems(shopId: string | number, force=false): Promise<MenuItem[]> {
    const uid = auth.currentUser?.uid;
    if(!uid)throw new MerchantApiError("Sign in to load your menu.");
    const generation=proofGeneration;
    const age=menuProof ? Date.now()-menuProof.time : Infinity;
    const shop=menuProof?.uid===uid && age>=0 && age<30_000 ? menuProof.shop : await this.getMerchantShop();
    if (!shop || String(shop.id) !== String(shopId) || shop.approval_status!=="approved" || auth.currentUser?.uid!==uid || generation!==proofGeneration) throw new MerchantApiError("Menu shop ownership could not be verified.",403);
    const scope=JSON.stringify([uid,String(shopId)]);
    let recovering:MenuGuard|undefined;try{recovering=savedGuard("menu",scope,uncertainMenu);}catch{/* reads remain available */}
    if(force||recovering)menuCache.invalidate(scope);
    const rows=await menuCache.read(scope,async()=>{
      checkReadBackoff("catalog");
      return merchantRequestDeadline(async(signal,check)=>{
      const headers=await getApiAuthHeaders();check();
      const response=await fetch(`${getApiUrl()}/api/v1/catalog/shops/${encodeURIComponent(String(shop.id))}/menu`,{headers,signal,cache:"no-store"});
      check();observeReadBackoff("catalog",response);
      const data=await readJsonResponse(response);check();
      if(!response.ok||data.success!==true||!Array.isArray(data.menu_items))throw new MerchantApiError("Unable to load the authoritative shop menu.",response.status);
      if(auth.currentUser?.uid!==uid||generation!==proofGeneration)throw new MerchantApiError("Your session changed. Refresh the menu.");
      return data.menu_items;
      },sessionCurrent(uid,generation));
    },verifiedMenuRevision(shop.menu_revision));
    if(auth.currentUser?.uid!==uid||generation!==proofGeneration)throw new MerchantApiError("Your session changed. Refresh the menu.");
    if(recovering&&!activeWrites.has("menu:"+scope)&&uncertainMenu.get(scope)===recovering){
      const row=rows.find(item=>String(item.id)===recovering.itemId) as unknown as Record<string,unknown>|undefined;
      // Absence or unchanged inputs cannot rule out a late commit. Keep the guard.
      if(row&&(recovering.operation==="create"||(Array.isArray(recovering.fields)&&recovering.fields.length>0&&await menuFingerprint(recovering.fields,row)!==recovering.fingerprint))){
        if(sessionCurrent(uid,generation)()&&uncertainMenu.get(scope)===recovering&&!activeWrites.has("menu:"+scope))clearGuard("menu",scope,uncertainMenu);
      }
    }
    return rows;
  }

  private static async menuMutation(
    shopId:string|number,itemId:string|number,operation:"create"|"update"|"photo",
    expected:Record<string,unknown>|undefined,changes:Record<string,unknown>|undefined,photo?:Blob|null,
  ):Promise<Record<string,unknown>>{
    const uid=auth.currentUser?.uid,generation=proofGeneration;
    if(!uid)throw new MerchantApiError("Sign in to edit your menu.");
    const current=sessionCurrent(uid,generation),scope=scopeKey(uid,shopId),lock="menu:"+scope;
    if(activeWrites.has(lock))throw new MerchantApiError("A menu change is already being checked.");
    if(savedGuard("menu",scope,uncertainMenu)!==undefined){
      window.dispatchEvent(new Event("merchant-menu-uncertain"));
      throw new MerchantApiError("Previous menu change is unconfirmed. Review the refreshed menu before editing; contact support if unchanged.");
    }
    activeWrites.add(lock);
    let sent=false,definite=false;
    try{
      const item=await merchantRequestDeadline(async(signal,check)=>{
        const shop=await this.getMerchantShop();check();
        if(!shop||String(shop.id)!==String(shopId)||shop.approval_status!=="approved"||(operation==="photo"?shop.menu_photos_enabled!==true:shop.menu_editing_enabled!==true))throw new MerchantApiError(operation==="photo"?"Secure menu photos are unavailable for this shop.":"Menu editing is unavailable for this shop.");
        const headers=await getApiAuthHeaders();check();
        let body:Record<string,unknown>;
        if(operation==="photo"){
          let encoded:string|null=null;
          if(photo){
            if(photo.type!=="image/jpeg"||photo.size===0||photo.size>65536)throw new MerchantApiError("Photo must be a compressed JPEG up to 64 KB.");
            const bytes=new Uint8Array(await photo.arrayBuffer());check();let binary="";
            for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
            encoded=btoa(binary);
          }
          body={shop_id:String(shopId),item_id:String(itemId),expected_image_url:expected?.image_url,photo_base64:encoded};
        }else body={shop_id:String(shopId),item_id:String(itemId),operation,changes,expected};
        const fields=Object.keys(expected??{}).sort();
        const fingerprint=await menuFingerprint(fields,expected??{});check();
        reserveGuard("menu",scope,uncertainMenu,{itemId:String(itemId),operation,fields,fingerprint});
        menuCache.invalidate(scope);menuProof=null;sent=true;
        const path=operation==="photo"?"/api/v1/merchant/menu/photo":"/api/v1/merchant/menu/item";
        const response=await fetch(`${getApiUrl()}${path}`,{method:"POST",headers,signal,body:JSON.stringify(body)});
        const data=await readJsonResponse(response);check();
        if(!response.ok||data.success!==true||!data.item||typeof data.item!=="object"){
          definite=definiteRejection(response.status);
          throw new MerchantApiError(typeof data.error==="string"?data.error:"Menu save was not confirmed.",response.status);
        }
        const [saved]=validateMerchantMenu([data.item as Record<string,unknown>],shopId);
        if(String(saved.id)!==String(itemId)||(operation==="photo"?(photo?typeof saved.image_url!=="string"||!saved.image_url.startsWith("https://"):saved.image_url!==null):Object.entries(changes??{}).some(([key,value])=>saved[key]!==value)))throw new MerchantApiError("Menu save was not confirmed. Refresh before retrying.");
        return saved;
      },current);
      clearGuard("menu",scope,uncertainMenu);
      if(current()){menuCache.invalidate(scope);menuProof=null;window.dispatchEvent(new Event("merchant-menu-confirmed"));}
      return item;
    }catch(error){
      if(sent&&!definite){
        if(current()){activeWrites.delete(lock);menuCache.invalidate(scope);menuProof=null;window.dispatchEvent(new Event("merchant-menu-uncertain"));}
        throw new MerchantApiError("Menu change unconfirmed. Check the refreshed menu before editing; contact support if unchanged.");
      }
      if(sent&&definite)clearGuard("menu",scope,uncertainMenu);
      throw error;
    }finally{activeWrites.delete(lock);}
  }
  static async writeMenuItem(shopId:string|number,itemId:string|number,operation:"create"|"update",changes:Record<string,unknown>,expected?:Record<string,unknown>):Promise<Record<string,unknown>>{
    const finish=beginMerchantCriticalWork();
    try{
    return await this.menuMutation(shopId,itemId,operation,expected,changes);
    }finally{finish();}
  }
  static async writeMenuPhoto(shopId:string|number,itemId:string|number,expectedImage:string|null,photo:Blob|null):Promise<Record<string,unknown>>{
    const finish=beginMerchantCriticalWork();
    try{
    return await this.menuMutation(shopId,itemId,"photo",{image_url:expectedImage},undefined,photo);
    }finally{finish();}
  }

  static async getOrders(signal:AbortSignal,stillCurrent:()=>boolean): Promise<Record<string, unknown>[]> {
    const user=auth.currentUser,generation=proofGeneration;
    const checkCurrent=()=>{
      if(!user||auth.currentUser!==user||generation!==proofGeneration||signal?.aborted||!stillCurrent())
        throw new MerchantApiError("Order refresh no longer belongs to the active shop. Retry if needed.");
    };
    checkCurrent();checkReadBackoff("orders");
    const apiUrl = getApiUrl();
    const headers = await getApiAuthHeaders();
    // Firebase token retrieval cannot be aborted; never start transport after
    // its deadline or after the authenticated shop/account changed.
    checkCurrent();
    let response: Response;
    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/orders`, { method: "GET", headers,signal,cache:"no-store" });
    } catch {
      checkCurrent();
      throw new MerchantApiError("Unable to reach the LocalEats order service.");
    }
    checkCurrent();
    observeReadBackoff("orders",response);
    const data = await readJsonResponse(response);
    checkCurrent();
    if (!response.ok) {
      throw new MerchantApiError(
        typeof data.error === "string" ? data.error : "Unable to load orders.",
        response.status,
      );
    }
    if (data.success!==true || !Array.isArray(data.orders)) {
      throw new MerchantApiError("LocalEats order service returned invalid orders.", response.status);
    }
    const orders=data.orders.map(mapApiOrder);
    const ids=orders.map(order=>String(order.id));
    if(new Set(ids).size!==ids.length)
      throw new MerchantApiError("Duplicate orders received. Refresh the order list.");
    return orders;
  }

  static hasPendingPickupCommand(order:Record<string,unknown>):boolean {
    return this.getPendingPickupCommandPath(order)!==null;
  }
  static getPendingPickupCommandPath(order:Record<string,unknown>):string|null {
    return pickupRecovery.pendingPath(order);
  }
  private static async sendPickupCommand(order:Record<string,unknown>,command:ReturnType<typeof pickupCommand>) {
    pickupMutationsDisabled();
    return pickupRecovery.send(order,command);
  }
  static async retryPendingPickupOrder(order:Record<string,unknown>) {
    return pickupRecovery.retry(order);
  }
  static async transitionPickupOrder(order:Record<string,unknown>,action:PickupAction,extra:Record<string,unknown>={}):Promise<Record<string,unknown>> {
    if(!auth.currentUser?.uid)throw new MerchantApiError("Sign in before changing an order.");
    if(this.hasPendingPickupCommand(order))throw new MerchantApiError("Use Retry previous action before sending another command.");
    return this.sendPickupCommand(order,pickupCommand(order,action,extra));
  }

  static async transitionOrder(orderId: string, action: "accept" | "ready"): Promise<Record<string, unknown>> {
    const finish=beginMerchantCriticalWork();
    try{
    const apiUrl = getApiUrl();
    const headers = await getApiAuthHeaders();
    let response: Response;
    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/orders/${encodeURIComponent(orderId)}/${action}`, {
        method: "POST",
        headers,
      });
    } catch {
      throw new MerchantApiError("Unable to reach the LocalEats order service.");
    }
    const data = await readJsonResponse(response);
    if (!response.ok) {
      throw new MerchantApiError(
        typeof data.error === "string" ? data.error : "Unable to update order.",
        response.status,
      );
    }
    if (!data.order || typeof data.order !== "object" || Array.isArray(data.order)) {
      throw new MerchantApiError("LocalEats order service returned an invalid order.", response.status);
    }
    return data.order;
    }finally{finish();}
  }

  /**
   * Fetches the verified shop for the authenticated merchant from the authoritative API.
   * Returns null ONLY if the merchant explicitly has no shop (404).
   * Throws errors for authentication, authorization, or server failures.
   */
  static async getMerchantShop(): Promise<VerifiedMerchantShop | null> {
    const uid=auth.currentUser?.uid;
    if(!uid)throw new MerchantApiError("Sign in to verify merchant shop.");
    const generation=proofGeneration;
    if(pendingShopRead?.uid===uid && pendingShopRead.generation===generation)return pendingShopRead.task;
    menuProof=null;
    const task=merchantRequestDeadline((signal,check)=>retryTransientShopRead(
      ()=>this.fetchMerchantShop(uid,signal,check),check,
      error=>error instanceof MerchantApiError && merchantReadBackoff.remaining("shop")===0 &&
        ([502,503,504].includes(error.status??0) || (error.status===null && error.message==="Unable to reach the LocalEats merchant service."))
    ),sessionCurrent(uid,generation)).then(shop=>{
      if(auth.currentUser?.uid!==uid||generation!==proofGeneration)throw new MerchantApiError("Your session changed. Verify shop again.");
      if(shop && shop.approval_status==="approved"){
        menuProof={uid,shop,time:Date.now()};
        const scope=scopeKey(uid,shop.id);
        try{const pending=savedGuard("availability",scope,uncertainAvailability);
          if(pending!==undefined&&!activeWrites.has("availability:"+scope)&&Number(shop.availability_revision)>pending)clearGuard("availability",scope,uncertainAvailability);
        }catch{/* verified shop reads remain available with storage blocked */}
      }
      return shop;
    });
    pendingShopRead={uid,generation,task};
    try{return await task}finally{if(pendingShopRead?.task===task)pendingShopRead=null;}
  }

  private static async fetchMerchantShop(uid:string,signal:AbortSignal,check:()=>void):Promise<VerifiedMerchantShop|null>{
    checkReadBackoff("shop");
    const apiUrl = getApiUrl();

    const headers = await getApiAuthHeaders();
    check();
    let response: Response;

    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/shop`, {
        method: "GET",
        headers,signal,cache:"no-store",
      });
    } catch {
      throw new MerchantApiError("Unable to reach the LocalEats merchant service.");
    }

    check();
    observeReadBackoff("shop",response);
    const data = await readJsonResponse(response);
    check();
    if (response.status === 404) {
      if (data.error === "Merchant shop not mapped") {
        return null;
      }
      throw new MerchantApiError("LocalEats merchant service returned an unexpected not-found response.", 404);
    }

    if (!response.ok) {
      throw new MerchantApiError(
        typeof data.error === "string" ? data.error : "Unable to verify merchant shop.",
        response.status,
      );
    }

    const shop = data.shop || (data as VerifiedMerchantShop);
    if (!shop || shop.id === null || shop.id === undefined) {
      throw new MerchantApiError("LocalEats merchant service returned an invalid shop.", response.status);
    }

    try {requireOwnedShop(shop,uid);} catch {
      throw new MerchantApiError("Shop access could not be verified.",403);
    }
    return shop as VerifiedMerchantShop;
  }

  /** Capture the authenticated setup scope before any asynchronous upload. */
  static captureShopSetupSession(): () => boolean {
    const uid = auth.currentUser?.uid;
    const generation = proofGeneration;
    return () => Boolean(uid && sessionCurrent(uid,generation)());
  }

  static async createShop(input: MerchantShopCreateInput): Promise<VerifiedMerchantShop> {
    const finish = beginMerchantCriticalWork();
    const uid = auth.currentUser?.uid;
    const current = this.captureShopSetupSession();
    try {
      if (!uid) throw new MerchantApiError("Sign in to create your shop.");
      return await merchantRequestDeadline(async(signal,check) => {
        const apiUrl = getApiUrl();
        const headers = await getApiAuthHeaders();
        check();
        let response: Response;
        try {
          response = await fetch(`${apiUrl}/api/v1/merchant/shop`, {
            method: "POST", headers, body: JSON.stringify(input), signal,
          });
        } catch {
          throw new MerchantApiError("Unable to reach the LocalEats merchant service.");
        }
        check();
        const data = await readJsonResponse(response);
        check();
        if (!response.ok) {
          throw new MerchantApiError(
            typeof data.error === "string" ? data.error : "Unable to create merchant shop.",
            response.status,
          );
        }
        const shop = data.shop || (data as VerifiedMerchantShop);
        if (!shop || shop.id === null || shop.id === undefined) {
          throw new MerchantApiError("LocalEats merchant service returned an invalid shop.", response.status);
        }
        requireOwnedShop(shop, uid);
        return shop as VerifiedMerchantShop;
      }, current);
    } finally { finish(); }
  }
}
