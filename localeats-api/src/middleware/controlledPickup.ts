import {OrderContractError} from "../orders/orderContract.js";
export const CONTROLLED_PICKUP_SHOP = "shop-my-kota-ivory-park";

type ControlledPickupScope={shopId:string;customerUid:string};
const validUid=(value:unknown):value is string=>typeof value==="string" && value.length>0 && value.length<=128 &&
 value.trim()===value && !/\s/.test(value) &&
 ![...value].some(character=>{const code=character.charCodeAt(0);return code<32 || code===127;});
// Match the pickup request's 100-character shop ID bound. Only one exact ID,
// never a wildcard, list, display name or client-provided configuration.
const validVendorShop=(value:unknown):value is string=>typeof value==="string" &&
 value.trim()===value && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value) && value!==CONTROLLED_PICKUP_SHOP;

// The explicit vendor pilot replaces (never adds to) the old test scope.
// Absent/false retains the existing test-only behavior. An invalid explicit
// mode or incomplete vendor configuration authorizes neither scope.
function configuredScope(environment:NodeJS.ProcessEnv):ControlledPickupScope|null{
 const mode=environment.PICKUP_VENDOR_PILOT_ENABLED;
 if(mode==="true"){
  const shopId=environment.PICKUP_VENDOR_PILOT_SHOP_ID;
  const customerUid=environment.PICKUP_VENDOR_PILOT_CUSTOMER_UID;
  return validVendorShop(shopId)&&validUid(customerUid)?{shopId,customerUid}:null;
 }
 if(mode!==undefined && mode!=="false")return null;
 const customerUid=environment.PICKUP_TEST_CUSTOMER_UID;
 return validUid(customerUid)?{shopId:CONTROLLED_PICKUP_SHOP,customerUid}:null;
}

// Diagnostics expose only a boolean. Neither configured ID is returned.
export const hasConfiguredControlledPickupScope=(environment:NodeJS.ProcessEnv=process.env):boolean=>
 configuredScope(environment)!==null;

// Profile writes stay restricted to the single verified pilot participant;
// this does not enable the independent public profile-write capability.
export function canWriteControlledPickupProfile(uid:unknown,environment:NodeJS.ProcessEnv=process.env):boolean{
 const scope=configuredScope(environment);
 return environment.PICKUP_WRITES_ENABLED==="true" && scope!==null && uid===scope.customerUid;
}

// Server-only configuration. Never derive test identity from a request body,
// email or shop owner. Separate order pricing, ownership and SQL checks remain.
export function assertControlledPickup(order:{shop_id?:unknown;user_id?:unknown},environment:NodeJS.ProcessEnv=process.env):void {
 if(environment.PICKUP_WRITES_ENABLED!=="true")throw new OrderContractError(503,"PICKUP_WRITES_DISABLED","Pickup writes are disabled.");
 const scope=configuredScope(environment);
 if(!scope)throw new OrderContractError(503,"PICKUP_TEST_ALLOWLIST_REQUIRED","Controlled pickup scope is not configured.");
 if(order.shop_id!==scope.shopId || order.user_id!==scope.customerUid)
  throw new OrderContractError(403,"PICKUP_TEST_NOT_ALLOWED","This order is outside the controlled pickup pilot.");
}

export function canSubmitControlledPickup(order: {shop_id?: unknown; user_id?: unknown}): boolean {
 try {
  assertControlledPickup(order);
  return true;
 } catch (error) {
  if (error instanceof OrderContractError) return false;
  throw error;
 }
}
