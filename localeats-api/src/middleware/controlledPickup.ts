import {OrderContractError} from "../orders/orderContract.js";
export const CONTROLLED_PICKUP_SHOP = "shop-my-kota-ivory-park";
export function parsePublicCatalogPilotIds(value: string | undefined): ReadonlySet<string> | null {
  if (value === undefined) return null;
  return new Set(value.split(",").map(id => id.trim()).filter(id => /^[A-Za-z0-9_-]{1,128}$/.test(id)));
}

export function publicPickupShopIds(environment: NodeJS.ProcessEnv = process.env): ReadonlySet<string> {
  const ids = new Set(parsePublicCatalogPilotIds(environment.PUBLIC_CATALOG_PILOT_SHOP_IDS) ?? []);
  // My-Kota is a fictional test vendor, never a public launch vendor.
  ids.delete(CONTROLLED_PICKUP_SHOP);
  return ids;
}
// Server-only configuration. Never derive test identity from a request body, email or shop owner.
export function assertControlledPickup(order:{shop_id?:unknown;user_id?:unknown},environment:NodeJS.ProcessEnv=process.env):void {
 if(environment.PICKUP_WRITES_ENABLED!=="true")throw new OrderContractError(503,"PICKUP_WRITES_DISABLED","Pickup writes are disabled.");
 const customer=environment.PICKUP_TEST_CUSTOMER_UID;
 if(typeof customer!=="string" || !customer || customer.length>128 || customer.trim()!==customer || (/\s/.test(customer) || [...customer].some(character => { const code = character.charCodeAt(0); return code < 32 || code === 127; })))
  throw new OrderContractError(503,"PICKUP_TEST_ALLOWLIST_REQUIRED","Controlled pickup test identity is not configured.");
 if(order.shop_id!==CONTROLLED_PICKUP_SHOP || order.user_id!==customer)
  throw new OrderContractError(403,"PICKUP_TEST_NOT_ALLOWED","This order is outside the controlled pickup test.");
}

// Public pickup is explicitly opt-in. Existing orders can finish even after
// their shop is unpublished; route and database ownership checks still apply.
export function assertPickupAdmission(
  order: {shop_id?: unknown; user_id?: unknown},
  environment: NodeJS.ProcessEnv = process.env,
  existingOrder = false,
): void {
  if (environment.PICKUP_PUBLIC_ORDERING_ENABLED !== "true") {
    assertControlledPickup(order, environment);
    return;
  }
  if (environment.PICKUP_WRITES_ENABLED !== "true") {
    throw new OrderContractError(503, "PICKUP_WRITES_DISABLED", "Pickup writes are disabled.");
  }
  if (typeof order.user_id !== "string" || !order.user_id || typeof order.shop_id !== "string" ||
      !order.shop_id || order.shop_id === CONTROLLED_PICKUP_SHOP) {
    throw new OrderContractError(403, "PICKUP_PUBLIC_NOT_ALLOWED", "This shop is unavailable for public pickup.");
  }
  if (!existingOrder && !publicPickupShopIds(environment).has(order.shop_id)) {
    throw new OrderContractError(403, "PICKUP_PUBLIC_NOT_ALLOWED", "This shop is unavailable for public pickup.");
  }
}

export function canSubmitPickup(order: {shop_id?: unknown; user_id?: unknown}): boolean {
  try {
    assertPickupAdmission(order);
    return true;
  } catch (error) {
    if (error instanceof OrderContractError) return false;
    throw error;
  }
}
