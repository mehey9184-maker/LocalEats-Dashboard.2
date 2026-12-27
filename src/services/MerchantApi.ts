import {validateMerchantMenu} from "./merchantMenuPolicy";
import {auth} from "../lib/firebase";
import {isPickupOrder,mapApiOrder,requireOwnedShop,pickupCommand,pickupMutationsDisabled,type PickupAction} from "./merchantPickupPolicy";
import { getApiAuthHeaders } from "../lib/apiAuth";

export type VerifiedMerchantShop = {
  id: string | number;
  owner_id: string;
  name?: string;
  is_active?: boolean;
  [key: string]: any;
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

export class MerchantApiError extends Error {
  status: number | null;
  code?: string;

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

export class MerchantApi {
  static async setAvailability(shopId:string|number,open:boolean,confirmOutsideHours=false,expectedRevision?:number):Promise<VerifiedMerchantShop> {
    const uid=auth.currentUser?.uid;
    const shop=await this.getMerchantShop();
    if(!uid || !shop || String(shop.id)!==String(shopId)) throw new MerchantApiError("Shop ownership could not be verified.");
    const revision=expectedRevision ?? Number(shop.availability_revision);
    if(!Number.isSafeInteger(revision) || revision<0) throw new MerchantApiError("Availability schema is not activated yet.");
    const response=await fetch(`${getApiUrl()}/api/v1/merchant/shop/availability`,{method:"PATCH",headers:await getApiAuthHeaders(),body:JSON.stringify({shop_id:String(shopId),open,confirm_outside_hours:confirmOutsideHours,expected_revision:revision})});
    const data=await readJsonResponse(response);
    if(!response.ok || data.success!==true){const error=new MerchantApiError(typeof data.error==="string"?data.error:"Availability was not saved.",response.status);error.code=typeof data.code==="string"?data.code:undefined;
      // Preserve the revision for the explicit outside-hours confirmation, never rebase a stale command.
      (error as any).expectedRevision=revision;throw error;}
    if(auth.currentUser?.uid!==uid || !data.shop || String(data.shop.id)!==String(shopId) || typeof data.shop.is_active!=="boolean") throw new MerchantApiError("Availability persistence was not confirmed. Refresh before retrying.");
    requireOwnedShop(data.shop,uid);
    return data.shop;
  }

  static async getMenuItems(shopId: string | number, signal?: AbortSignal): Promise<any[]> {
    const uid = auth.currentUser?.uid;
    const shop = await this.getMerchantShop(signal);
    if (!shop || String(shop.id) !== String(shopId)) throw new MerchantApiError("Menu shop ownership could not be verified.",403);
    const response = await fetch(`${getApiUrl()}/api/v1/catalog/shops/${encodeURIComponent(String(shop.id))}/menu`, {signal,cache:"no-store",headers: await getApiAuthHeaders()});
    const data = await readJsonResponse(response);
    if (!response.ok || data.success !== true || !Array.isArray(data.menu_items)) throw new MerchantApiError("Unable to load the authoritative shop menu.", response.status);
    if (!uid || auth.currentUser?.uid !== uid) throw new MerchantApiError("Your session changed. Refresh the menu.",401);
    return validateMerchantMenu(data.menu_items, shop.id);
  }

  static async getOrders(signal?: AbortSignal): Promise<Record<string, unknown>[]> {
    const uid = auth.currentUser?.uid;
    const apiUrl = getApiUrl();
    const headers = await getApiAuthHeaders();
    let response: Response;
    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/orders`, { method: "GET", headers, signal, cache:"no-store" });
    } catch {
      throw new MerchantApiError("Unable to reach the LocalEats order service.");
    }
    const data = await readJsonResponse(response);
    if (!response.ok) {
      throw new MerchantApiError(
        typeof data.error === "string" ? data.error : "Unable to load orders.",
        response.status,
      );
    }
    if (data.success!==true || !Array.isArray(data.orders)) {
      throw new MerchantApiError("LocalEats order service returned invalid orders.", response.status);
    }
    if (!uid || auth.currentUser?.uid !== uid) throw new MerchantApiError("Your session changed. Refresh orders.",401);
    const orders = data.orders.map(mapApiOrder);
    if (new Set(orders.map(order=>order.id)).size !== orders.length)
      throw new MerchantApiError("Duplicate orders received. Refresh the order list.");
    return orders;
  }

  static hasPendingPickupCommand(order:any):boolean {
    const uid=auth.currentUser?.uid; return !!uid && !!sessionStorage.getItem(`pickup-command:${uid}:${order.id}`);
  }
  private static async sendPickupCommand(order:Record<string,unknown>,command:any,key:string) {
    pickupMutationsDisabled();
    sessionStorage.setItem(key,JSON.stringify(command));
    const uid = auth.currentUser?.uid;
    const controller = new AbortController();
    // The server might have committed before a lost reply. Keep the original
    // command for an explicit retry, even when headers or JSON parsing stall.
    const request = async () => {
      const headers = await getApiAuthHeaders();
      controller.signal.throwIfAborted();
      if (!uid || auth.currentUser?.uid !== uid) throw new MerchantApiError("Your session changed.");
      const response = await fetch(`${getApiUrl()}/api/v1/merchant/orders/${encodeURIComponent(String(order.id))}/${command.path}`, {
        method:"POST", headers, body:JSON.stringify(command.body), signal:controller.signal
      });
      const result = await readJsonResponse(response);
      if (auth.currentUser?.uid !== uid) throw new MerchantApiError("Your session changed.");
      return {response, result};
    };
    let timer: ReturnType<typeof setTimeout>;
    const deadline = new Promise<never>((_,reject)=>{
      timer = setTimeout(()=>{
        reject(new MerchantApiError("Outcome unconfirmed. Refresh orders or retry the previous action."));
        controller.abort();
      },15000);
    });
    const {response,result} = await Promise.race([request(),deadline]).finally(()=>clearTimeout(timer));
    if(!response.ok || result.success!==true || !result.order || typeof result.order.id!=="string") {
      if([400,403,404,409,422].includes(response.status))sessionStorage.removeItem(key);
      throw new MerchantApiError(typeof result.error==="string" ? result.error : "The API did not confirm persistence.",response.status);
    }
    // A retry can return the current order several steps after the original command.
    // Check the wire status before mapApiOrder translates ready and collected for display.
    const saved=result.order;
    const expected=command.body.expected_revision;
    const revision=saved.revision;
    const steps=["preparing:unpaid","ready_for_pickup:unpaid","ready_for_pickup:paid","collected:paid"];
    const start=["accept","ready","payment-confirmation","collect"].indexOf(command.path);
    const delta=Number(revision)-expected;
    const state=String(saved.status)+":"+String(saved.payment_status);
    const matches=command.path==="reject"
      ? delta===1 && state==="cancelled:unpaid"
      : start>=0 && steps[start+delta-1]===state;
    if(!isPickupOrder(saved) || !Number.isSafeInteger(expected) || expected<0 ||
       !Number.isSafeInteger(revision) || delta<1 || !matches ||
       (saved.pickup_status!=null && saved.pickup_status!==saved.status) ||
       (delta>1 && result.replayed===false) ||
       (command.path==="payment-confirmation" && saved.payment_method!==command.body.payment_method) ||
       (command.path==="collect" && command.body.handover_confirmed!==true)) {
      throw new MerchantApiError("Pickup change unconfirmed. Refresh and retry the previous action.");
    }
    const confirmed=mapApiOrder(result.order);
    if(String(confirmed.id)!==String(order.id) || String(confirmed.shop_id)!==String(order.shop_id))throw new MerchantApiError("The API confirmed a different order.");
    sessionStorage.removeItem(key);return confirmed;
  }
  static async retryPendingPickupOrder(order:Record<string,unknown>) {
    const uid=auth.currentUser?.uid;if(!uid)throw new MerchantApiError("Sign in first.");
    const key=`pickup-command:${uid}:${order.id}`,stored=sessionStorage.getItem(key);
    if(!stored)throw new MerchantApiError("No unresolved command exists.");
    return this.sendPickupCommand(order,JSON.parse(stored),key);
  }
  static async transitionPickupOrder(order:Record<string,unknown>,action:PickupAction,extra:Record<string,unknown>={}):Promise<Record<string,unknown>> {
    const uid=auth.currentUser?.uid;if(!uid)throw new MerchantApiError("Sign in before changing an order.");
    const key=`pickup-command:${uid}:${order.id}`;
    if(sessionStorage.getItem(key))throw new MerchantApiError("Use Retry previous action before sending another command.");
    return this.sendPickupCommand(order,pickupCommand(order,action,extra),key);
  }

  static async transitionOrder(orderId: string, action: "accept" | "ready"): Promise<Record<string, unknown>> {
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
  }

  /**
   * Fetches the verified shop for the authenticated merchant from the authoritative API.
   * Returns null ONLY if the merchant explicitly has no shop (404).
   * Throws errors for authentication, authorization, or server failures.
   */
  static async getMerchantShop(signal?: AbortSignal): Promise<VerifiedMerchantShop | null> {
    const apiUrl = getApiUrl();

    const headers = await getApiAuthHeaders();
    let response: Response;

    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/shop`, {
        method: "GET", signal, cache:"no-store",
        headers,
      });
    } catch {
      throw new MerchantApiError("Unable to reach the LocalEats merchant service.");
    }

    const data = await readJsonResponse(response);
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

    try {
      requireOwnedShop(shop,auth.currentUser?.uid || "");
    } catch {
      throw new MerchantApiError("Shop access could not be verified.",403);
    }
    return shop as VerifiedMerchantShop;
  }

  static async createShop(input: MerchantShopCreateInput): Promise<VerifiedMerchantShop> {
    const apiUrl = getApiUrl();
    const headers = await getApiAuthHeaders();
    let response: Response;

    try {
      response = await fetch(`${apiUrl}/api/v1/merchant/shop`, {
        method: "POST",
        headers,
        body: JSON.stringify(input),
      });
    } catch {
      throw new MerchantApiError("Unable to reach the LocalEats merchant service.");
    }

    const data = await readJsonResponse(response);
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

    return shop as VerifiedMerchantShop;
  }
}
