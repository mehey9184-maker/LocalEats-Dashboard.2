import {effectiveShop} from "../orders/shopAvailability.js";
import { Router, Response } from "express";
import { AuthenticatedRequest, authenticateFirebase } from "../middleware/authenticateFirebase.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

import {createMenuWriter} from "../merchant/menuContract.js";
import {createMenuPhotoWriter,MENU_PHOTO_BUCKET} from "../merchant/menuPhotoContract.js";
const router = Router();
const writeMenu=createMenuWriter(args=>supabaseAdmin.rpc("merchant_write_menu_item",args));
const photos=supabaseAdmin.storage.from(MENU_PHOTO_BUCKET);
const writePhoto=createMenuPhotoWriter({
 lookup:async(uid,shop,item)=>{
  const verified=await supabaseAdmin.from("shops").select("id").eq("id",shop).eq("owner_id",uid).eq("approval_status","approved").is("archived_at",null).maybeSingle();
  if(verified.error)throw Error("MENU_LOOKUP_UNAVAILABLE");if(!verified.data)return null;
  const row=await supabaseAdmin.from("menu_items").select("image_url").eq("shop_id",shop).eq("id",item).maybeSingle();
  if(row.error)throw Error("MENU_LOOKUP_UNAVAILABLE");if(!row.data)return null;
  return {current:row.data.image_url??null};
 },
 countVersions:async(shop,item)=>{
  const folders=await photos.list(shop,{limit:100,sortBy:{column:"name",order:"asc"}});
  if(folders.error)throw Error("MENU_STORAGE_UNAVAILABLE");
  if(folders.data.length>=100&&!folders.data.some(row=>row.name===item))return 6;
  const versions=await photos.list(shop+"/"+item,{limit:6});
  if(versions.error)throw Error("MENU_STORAGE_UNAVAILABLE");return versions.data.length;
 },
 upload:async(path,data)=>{
  const result=await photos.upload(path,data,{contentType:"image/jpeg",cacheControl:"31536000",upsert:false});
  if(result.error||result.data?.path!==path)throw Error("MENU_STORAGE_UNAVAILABLE");
  return photos.getPublicUrl(path).data.publicUrl;
 },
 commit:async(uid,shop,item,expected,url)=>{
  const result=await supabaseAdmin.rpc("merchant_set_menu_photo",{p_uid:uid,p_shop_id:shop,p_item_id:item,p_expected:expected,p_url:url});
  if(result.error)throw Error(result.error.message);return result.data;
 },
 remove:async(path)=>{const result=await photos.remove([path]);if(result.error)throw Error("MENU_STORAGE_CLEANUP_UNAVAILABLE");},
});
router.post("/menu/photo",authenticateFirebase,async(req:AuthenticatedRequest,res:Response):Promise<void>=>{
 if(process.env.MERCHANT_MENU_WRITES_ENABLED!=="true"||!process.env.MERCHANT_MENU_PHOTO_SHOP_ID||req.body?.shop_id!==process.env.MERCHANT_MENU_PHOTO_SHOP_ID){res.status(503).json({success:false,code:"MENU_PHOTOS_DISABLED",error:"Secure menu photos are not activated yet."});return;}
 const result=await writePhoto(req.authUser,req.body);console.info("[menu-photo] result",result.status,result.body.code??"saved");res.status(result.status).json(result.body);
});

router.post("/menu/item",authenticateFirebase,async(req:AuthenticatedRequest,res:Response):Promise<void>=>{
 if(process.env.MERCHANT_MENU_WRITES_ENABLED!=="true"){res.status(503).json({success:false,code:"MENU_WRITES_DISABLED",error:"Menu editing is not activated yet."});return;}
 const result=await writeMenu(req.authUser,req.body);res.status(result.status).json(result.body);
});

router.patch("/shop/availability", authenticateFirebase, async (req:AuthenticatedRequest,res:Response):Promise<void>=>{
 if(process.env.MERCHANT_AVAILABILITY_WRITES_ENABLED!=="true") {res.status(503).json({success:false,code:"AVAILABILITY_WRITES_DISABLED",error:"Availability updates are not activated yet."});return;}
 const body=req.body;
 if(!body || typeof body!=="object" || Array.isArray(body) || Object.keys(body).some(k=>!["shop_id","open","confirm_outside_hours","expected_revision"].includes(k)) || typeof body.shop_id!=="string" || !body.shop_id.trim() || typeof body.open!=="boolean" || typeof body.confirm_outside_hours!=="boolean" || !Number.isSafeInteger(body.expected_revision) || body.expected_revision<0) {
  res.status(400).json({success:false,code:"INVALID_REQUEST",error:"Invalid availability request."});return;
 }
 try {
  const {data,error}=await supabaseAdmin.rpc("merchant_set_availability",{p_uid:req.authUser!.uid,p_shop_id:body.shop_id,p_open:body.open,p_confirm_outside:body.confirm_outside_hours,p_expected_revision:body.expected_revision});
  if(error){const code=error.message;const status=code==="FORBIDDEN"?403:["AVAILABILITY_CHANGED","OUTSIDE_HOURS_CONFIRMATION_REQUIRED","SHOP_UNAVAILABLE"].includes(code)?409:503;
   res.status(status).json({success:false,code:status===503?"AVAILABILITY_PERSISTENCE_UNAVAILABLE":code,error:status===503?"Availability could not be saved.":code});return;}
  if(!data || data.id!==body.shop_id || data.owner_id!==req.authUser!.uid || data.is_active!==body.open || data.effective_is_active!==body.open || !Number.isSafeInteger(Number(data.availability_revision))) throw Error("Unconfirmed persistence");
  res.json({success:true,shop:effectiveShop(data)});
 }catch{res.status(503).json({success:false,code:"AVAILABILITY_PERSISTENCE_UNCONFIRMED",error:"Availability was not confirmed. Refresh before retrying."});}
});

const ALLOWED_CREATE_FIELDS = new Set([
  "name",
  "category",
  "description",
  "phone",
  "location",
  "latitude",
  "longitude",
  "opening_time",
  "closing_time",
  "logo_url",
  "story",
]);

const isValidTime = (value: unknown): value is string =>
  typeof value === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());

router.get("/shop", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const uid = req.authUser?.uid;

    if (!uid) {
      res.status(401).json({
        success: false,
        error: "Unauthorized",
      });
      return;
    }

    const { data: shops, error } = await supabaseAdmin
      .from("shops_with_availability")
      .select("*")
      .eq("owner_id", uid)
      .is("archived_at", null);

    if (error) {
      console.error("Supabase merchant shop query error:", error);

      res.status(503).json({success:false,code:"AVAILABILITY_SCHEMA_UNAVAILABLE",error:"Shop availability is not activated or could not be loaded."});
      return;
    }

    if (!shops || shops.length === 0) {
      res.status(404).json({
        success: false,
        error: "Merchant shop not mapped",
      });
      return;
    }

    if (shops.length > 1) {
      res.status(409).json({
        success: false,
        error: "Multiple current shops mapped to merchant",
      });
      return;
    }

    res.status(200).json({
      success: true,
      shop: {...effectiveShop(shops[0]),menu_editing_enabled:process.env.MERCHANT_MENU_WRITES_ENABLED==="true"&&shops[0].approval_status==="approved",menu_photos_enabled:process.env.MERCHANT_MENU_WRITES_ENABLED==="true"&&process.env.MERCHANT_MENU_PHOTO_SHOP_ID===shops[0].id&&shops[0].approval_status==="approved"},
    });
  } catch (err) {
    console.error("Error fetching merchant shop:", err);

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
    });
  }
});

router.post("/shop", authenticateFirebase, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const uid = req.authUser?.uid;

    if (!uid) {
      res.status(401).json({
        success: false,
        error: "Unauthorized",
      });
      return;
    }

    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({
        success: false,
        error: "Invalid request body",
      });
      return;
    }

    for (const field of Object.keys(body)) {
      if (!ALLOWED_CREATE_FIELDS.has(field)) {
        res.status(400).json({
          success: false,
          error: `Field '${field}' is not allowed in request body`,
        });
        return;
      }
    }

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const category =
      typeof body.category === "string" ? body.category.trim() : "";

    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    const location =
      typeof body.location === "string" ? body.location.trim() : "";

    const story =
      typeof body.story === "string" ? body.story.trim() : "";

    const logoUrl =
      typeof body.logo_url === "string" ? body.logo_url.trim() : "";

    if (!name || name.length > 100) {
      res.status(400).json({
        success: false,
        error: "Invalid name",
      });
      return;
    }

    if (!category || category.length > 100) {
      res.status(400).json({
        success: false,
        error: "Invalid category",
      });
      return;
    }

    if (description.length > 500) {
      res.status(400).json({
        success: false,
        error: "Description too long",
      });
      return;
    }

    if (story.length > 1000) {
      res.status(400).json({
        success: false,
        error: "Story too long",
      });
      return;
    }

    if (!phone || phone.length > 20) {
      res.status(400).json({
        success: false,
        error: "Invalid phone",
      });
      return;
    }

    if (!location || location.length > 300) {
      res.status(400).json({
        success: false,
        error: "Invalid location",
      });
      return;
    }

    if (
      typeof body.latitude !== "number" ||
      !Number.isFinite(body.latitude) ||
      body.latitude < -90 ||
      body.latitude > 90
    ) {
      res.status(400).json({
        success: false,
        error: "Invalid latitude",
      });
      return;
    }

    if (
      typeof body.longitude !== "number" ||
      !Number.isFinite(body.longitude) ||
      body.longitude < -180 ||
      body.longitude > 180
    ) {
      res.status(400).json({
        success: false,
        error: "Invalid longitude",
      });
      return;
    }

    if (!isValidTime(body.opening_time)) {
      res.status(400).json({
        success: false,
        error: "Invalid opening_time (must be HH:MM)",
      });
      return;
    }

    if (!isValidTime(body.closing_time)) {
      res.status(400).json({
        success: false,
        error: "Invalid closing_time (must be HH:MM)",
      });
      return;
    }

    let parsedLogoUrl: URL;

    try {
      parsedLogoUrl = new URL(logoUrl);
    } catch {
      res.status(400).json({
        success: false,
        error: "Invalid logo_url",
      });
      return;
    }

    if (
      parsedLogoUrl.protocol !== "https:" ||
      parsedLogoUrl.hostname !== "res.cloudinary.com"
    ) {
      res.status(400).json({
        success: false,
        error: "logo_url must be a valid Cloudinary HTTPS URL",
      });
      return;
    }

    const {
      data: existingShops,
      error: existingError,
    } = await supabaseAdmin
      .from("shops")
      .select("id")
      .eq("owner_id", uid)
      .is("archived_at", null)
      .limit(1);

    if (existingError) {
      console.error(
        "Supabase merchant shop pre-check error:",
        existingError,
      );

      res.status(500).json({
        success: false,
        error: "Internal Server Error",
      });
      return;
    }

    if (existingShops && existingShops.length > 0) {
      res.status(409).json({
        success: false,
        error: "Merchant already has a current shop",
      });
      return;
    }

    const {
      data: newShop,
      error: insertError,
    } = await supabaseAdmin
      .from("shops")
      .insert({
        name,
        category,
        description,
        phone,
        location,

        latitude: body.latitude,
        longitude: body.longitude,

        lat: body.latitude,
        lng: body.longitude,

        opening_time: body.opening_time.trim(),
        closing_time: body.closing_time.trim(),

        logo_url: parsedLogoUrl.toString(),
        story,

        owner_id: uid,

        approval_status: "pending",
        approval_reason: null,

        archived_at: null,

        is_active: false,
      })
      .select("*")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        res.status(409).json({
          success: false,
          error: "Merchant already has a current shop",
        });
        return;
      }

      console.error(
        "Supabase merchant shop insert error:",
        insertError,
      );

      res.status(500).json({
        success: false,
        error: "Internal Server Error",
      });
      return;
    }

    res.status(201).json({
      success: true,
      shop: newShop,
    });
  } catch (err) {
    console.error(
      "Error creating merchant shop:",
      err,
    );

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
    });
  }
});

export default router;
