import { supabase } from "../lib/supabase";
import type { Shop } from "../types";

export const isValidUUID = (str: string | null | undefined): boolean => {
  if (!str) return false;
  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  return uuidRegex.test(str);
};

export * from "./verifiedShop";

export const fetchShopById = async (
  shopId: number | string,
  existingShops: Shop[] = []
): Promise<Shop | null> => {
  if (!shopId) return null;
  const numId = typeof shopId === "number" ? shopId : Number(shopId);

  // 1. Attempt fetching shop from Supabase with detailed error handling
  try {
    const { data, error } = await supabase
      .from("shops")
      .select("*")
      .eq("id", shopId)
      .maybeSingle();

    if (!error && data) {
      return data as Shop;
    }
  } catch (err) {
    console.debug(`[Shop Discovery] Network error fetching shop ${shopId}:`, err);
  }

  // 2. Fallback to existing shops in React state
  const stateMatch = existingShops.find(
    (s) => String(s.id) === String(shopId) || (!isNaN(numId) && Number(s.id) === numId)
  );
  if (stateMatch) return stateMatch;

  // 3. Fallback to cached local storage shops
  try {
    const cachedStr = localStorage.getItem("localeats_cached_shops");
    if (cachedStr) {
      const cachedList: Shop[] = JSON.parse(cachedStr);
      if (Array.isArray(cachedList)) {
        const cachedMatch = cachedList.find(
          (s) => String(s.id) === String(shopId) || (!isNaN(numId) && Number(s.id) === numId)
        );
        if (cachedMatch) return cachedMatch;
      }
    }
  } catch {
    // ignore
  }

  return null;
};
