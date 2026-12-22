export function validateMerchantMenu(rows: Record<string, unknown>[], shopId: string | number): Record<string, unknown>[] {
 const items = new Map<string, Record<string, unknown>>();
 for (const row of rows) {
  if (!row || row.id == null || String(row.shop_id) !== String(shopId) || typeof row.name !== "string" || typeof row.price !== "number" || !Number.isFinite(row.price) || row.price < 0 || typeof row.is_available !== "boolean") throw new Error("The API returned invalid menu data.");
  const key = String(row.id);
  if (items.has(key) && JSON.stringify(items.get(key)) !== JSON.stringify(row)) throw new Error("The API returned conflicting menu items.");
  items.set(key, row);
 }
 return [...items.values()];
}
export function menuWritesUnavailable(shop?: {approval_status?:string;menu_editing_enabled?:boolean}): boolean {
 return shop?.approval_status!=="approved" || shop.menu_editing_enabled!==true;
}
