import type { Shop, User } from "../types";

// State to hold the API-verified shop ID tied to a specific Firebase UID
type VerifiedOwnershipState = {
  firebaseUid: string | null;
  shopIds: Set<string>;
};

let verifiedState: VerifiedOwnershipState = {
  firebaseUid: null,
  shopIds: new Set<string>(),
};

export const registerVerifiedShopId = (firebaseUid: string, shopId: string | number) => {
  if (verifiedState.firebaseUid !== firebaseUid) {
    // Reset state if registering for a new user
    verifiedState = {
      firebaseUid,
      shopIds: new Set<string>(),
    };
  }
  verifiedState.shopIds.add(String(shopId));
};

export const clearVerifiedShopOwnership = () => {
  verifiedState = {
    firebaseUid: null,
    shopIds: new Set<string>(),
  };
};

/**
 * Returns true ONLY if the API has explicitly verified this merchant owns the shop.
 * All client-side bypasses (localStorage, email matching, shop 18, user_metadata)
 * have been removed per Phase 3 security hardening.
 */
export const isShopOwnedByUser = (shop: Shop, user: User | null): boolean => {
  if (!shop || !user) return false;

  // Strict check against API-verified ownership state scoped to the user
  if (verifiedState.firebaseUid === user.id && verifiedState.shopIds.has(String(shop.id))) {
    return true;
  }

  // NOTE: We no longer grant ownership based on localStorage, user_metadata,
  // email matching, or hardcoded IDs like 18.
  return false;
};

export const getOwnedShopIds = async (user: User | null, _currentShops: Shop[]): Promise<(number | string)[]> => {
  void _currentShops; // Unverified browser-provided shops never grant ownership.
  if (!user) return [];

  // If we have API-verified shops for this user, return them.
  if (verifiedState.firebaseUid === user.id && verifiedState.shopIds.size > 0) {
    return Array.from(verifiedState.shopIds);
  }

  // Operational shop selection must fail closed when the API has not verified ownership.
  return [];
};
