import { Router, Response } from "express";
import { authenticateFirebase, AuthenticatedRequest } from "../middleware/authenticateFirebase.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

const fields = new Set(["name", "price", "category", "description", "dietary_tags", "stock_quantity", "is_available", "image_url"]);

function validItem(item: Record<string, unknown>, create: boolean, fixtureImage?: RegExp): boolean {
  if (!Object.keys(item).length || Object.keys(item).some(key => !fields.has(key))) return false;
  if (create && (!Object.hasOwn(item, "name") || !Object.hasOwn(item, "price"))) return false;
  for (const [key, value] of Object.entries(item)) {
    if (key === "name" && (typeof value !== "string" || !value.trim() || value.length > 120)) return false;
    if (key === "price" && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100000 || Math.abs(value * 100 - Math.round(value * 100)) > 0.00001)) return false;
    if (key === "category" && (typeof value !== "string" || value.length > 100)) return false;
    if (key === "description" && (typeof value !== "string" || value.length > 2000)) return false;
    if (key === "dietary_tags" && (!Array.isArray(value) || value.length > 20 || value.some(tag => typeof tag !== "string" || tag.length > 80))) return false;
    if (key === "stock_quantity" && value !== null && (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > 1000000)) return false;
    if (key === "is_available" && typeof value !== "boolean") return false;
    if (key === "image_url" && value !== null && (typeof value !== "string" || (!/^https:\/\//i.test(value) && !fixtureImage?.test(value)) || value.length > 2048)) return false;
  }
  return true;
}

export function makeMerchantMenuRouter(fixtureImage?: RegExp) {
const router = Router();
router.get("/menu/:shopId", authenticateFirebase, async (req: AuthenticatedRequest, res: Response) => {
  res.set("Cache-Control", "no-store");
  const uid = req.authUser?.uid;
  if (!uid || req.authUser?.isAnonymous) { res.status(401).json({success:false,error:"Sign in to view your inventory."}); return; }
  if (process.env.MERCHANT_MENU_WRITES_ENABLED !== "true") { res.status(503).json({success:false,error:"Menu editing is not activated."}); return; }
  const shopId = String(req.params.shopId);
  try {
    const ownership = await supabaseAdmin.from("shops").select("id,owner_id").eq("id",shopId).eq("owner_id",uid).eq("approval_status","approved").is("archived_at",null).maybeSingle();
    if (ownership.error) throw ownership.error;
    if (!ownership.data || ownership.data.owner_id !== uid) { res.status(403).json({success:false,error:"You cannot view this inventory."}); return; }
    const {data,error} = await supabaseAdmin.from("menu_items").select("id,shop_id,name,price,description,image_url,category,is_available,created_at,dietary_tags,stock_quantity").eq("shop_id",shopId);
    if (error || !Array.isArray(data)) throw error ?? Error("Invalid inventory");
    res.json({success:true,menu_items:data});
  } catch { res.status(503).json({success:false,error:"Inventory could not be loaded."}); }
});

router.post("/menu/items", authenticateFirebase, async (req: AuthenticatedRequest, res: Response) => {
  res.set("Cache-Control", "no-store");
  if (process.env.MERCHANT_MENU_WRITES_ENABLED !== "true") { res.status(503).json({success:false,error:"Menu editing is not activated."}); return; }
  const uid = req.authUser?.uid;
  if (!uid || req.authUser?.isAnonymous) { res.status(401).json({success:false,error:"Sign in to edit your menu."}); return; }
  const {shop_id, item_id, item} = req.body ?? {};
  if (typeof shop_id !== "string" || !shop_id || shop_id.length > 128 || (item_id !== null && (typeof item_id !== "string" || !item_id || item_id.length > 128)) || !item || typeof item !== "object" || Array.isArray(item) || !validItem(item, item_id === null, fixtureImage)) {
    res.status(400).json({success:false,error:"Check the menu item name, price and stock."}); return;
  }
  try {
    const {data,error} = await supabaseAdmin.rpc("merchant_save_menu_item", {p_uid:uid,p_shop_id:shop_id,p_item_id:item_id,p_item:item});
    if (error) {
      if (error.message === "FORBIDDEN") { res.status(403).json({success:false,error:"You cannot edit this shop or item."}); return; }
      throw error;
    }
    if (!data || String(data.shop_id) !== shop_id || (item_id !== null && String(data.id) !== item_id) || data.id == null) throw Error("Unconfirmed menu save");
    res.json({success:true,item:data});
  } catch {
    res.status(503).json({success:false,error:"Menu save could not be confirmed. Refresh before retrying."});
  }
});
return router;
}
export default makeMerchantMenuRouter();
