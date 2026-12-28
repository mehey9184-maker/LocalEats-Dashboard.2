import {merchantMenuScope,selectMerchantMenuSnapshot,type MerchantMenuSnapshot} from "../services/merchantMenuSnapshot";
import {MerchantApi} from "../services/MerchantApi";
import {prepareMenuPhoto} from "../services/menuPhotoCompression";
import {menuWritesUnavailable} from "../services/merchantMenuPolicy";
import {menuCategoryOptions,menuCategoryValue,CUSTOM_MENU_CATEGORY} from "../services/merchantMenuCategories";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import Fuse from "fuse.js";
import {
  Plus,
  Search,
  Check,
  UtensilsCrossed,
  RotateCw,
  Upload,
  Image as ImageIcon,
  X,
  Store,
} from "lucide-react";
import { toast } from "sonner";

import { MenuItem, Shop, User } from "../types";
import { cn } from "../lib/utils";
import { getOptimizedCloudinaryUrl } from "../lib/cloudinary";
import { MerchantPhoto } from "./MerchantPhoto";
import { isShopOwnedByUser } from "../utils/shopOwnership";


const MENU_PAGE_SIZE=20;

export const DIETARY_TAGS = [
  "Halal",
  "Vegan",
  "Vegetarian",
  "Gluten-Free",
  "Spicy",
  "Dairy-Free",
  "Nut-Free",
  "Keto",
];

export const FoodPlaceholder = ({ size = 48 }: { size?: number }) => (
  <div className="w-full h-full bg-surface-container flex flex-col items-center justify-center text-on-surface-variant/40">
    <UtensilsCrossed size={size} />
  </div>
);

const isPlaceholderImage = (url?: string) => {
  if (!url) return true;
  return (
    url.includes("placeholder.com") ||
    url.includes("via.placeholder") ||
    url.includes("food-placeholder")
  );
};

export const validateImageFile = (file: File) => {
  const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!validTypes.includes(file.type)) {
    return { isValid: false, error: "Please select a valid image file (JPEG, PNG, WebP, or GIF)." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { isValid: false, error: "Image size exceeds 10MB limit." };
  }
  return { isValid: true };
};

export const getCroppedImg = (imageSrc: string, pixelCrop: { x: number; y: number; width: number; height: number }): Promise<Blob> => {
  const image = new Image();
  image.src = imageSrc;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  return new Promise((resolve, reject) => {
    image.onload = () => {
      canvas.width = pixelCrop.width;
      canvas.height = pixelCrop.height;
      if (ctx) {
        ctx.drawImage(
          image,
          pixelCrop.x,
          pixelCrop.y,
          pixelCrop.width,
          pixelCrop.height,
          0,
          0,
          pixelCrop.width,
          pixelCrop.height
        );
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("Canvas is empty"));
          return;
        }
        resolve(blob);
      }, "image/jpeg", 0.85);
    };
    image.onerror = (error) => reject(error);
  });
};

export const parseDescriptionAndTags = (descString?: string): { tags: string[]; description: string } => {
  if (!descString) return { tags: [], description: "" };
  const tagRegex = /\[Tags:\s*([^\]]+)\]/i;
  const match = descString.match(tagRegex);
  if (match) {
    const tags = match[1].split(",").map((t) => t.trim()).filter(Boolean);
    const cleanDesc = descString.replace(tagRegex, "").trim();
    return { tags, description: cleanDesc };
  }
  return { tags: [], description: descString };
};

interface MenuManagementProps {
  shops: Shop[];
  user: User | null;
  menuSnapshot: MerchantMenuSnapshot<MenuItem>;
  onRetryMenu: () => void;
  isBackgroundSyncing?:boolean;
}

export const MenuManagement: React.FC<MenuManagementProps> = ({
  shops,
  user,
  menuSnapshot,
  onRetryMenu,
  isBackgroundSyncing=false,
}) => {

  const userOwnedShops = useMemo(
    () => shops.filter((s) => isShopOwnedByUser(s, user)),
    [shops, user]
  );
  const findVerifiedShop = useCallback(
    (candidateShopId: string | number | null | undefined) =>
      candidateShopId === null || candidateShopId === undefined || candidateShopId === ""
        ? undefined
        : userOwnedShops.find((shop) => String(shop.id) === String(candidateShopId)),
    [userOwnedShops]
  );

  const [selectedShopId, setSelectedShopId] = useState<string | number | "all">(() => {
    try {
      const saved = localStorage.getItem("localeats_selected_menu_shop_id");
      if (saved) {
        if (saved === "all") return "all";
        const match = shops.find(
          (shop) => isShopOwnedByUser(shop, user) && String(shop.id) === String(saved)
        );
        if (match) return match.id;
      }
    } catch {
      // ignore
    }

    // Check if any owned shop has items in cached menu
    try {
      const cachedAll = localStorage.getItem("localeats_cached_menu_items");
      if (cachedAll) {
        const parsedAll = JSON.parse(cachedAll);
        if (Array.isArray(parsedAll) && parsedAll.length > 0) {
          const shopWithItems = shops.find((s) =>
            isShopOwnedByUser(s, user) &&
            parsedAll.some((item: MenuItem) => String(item.shop_id) === String(s.id))
          );
          if (shopWithItems) return shopWithItems.id;
        }
      }
    } catch {
      // ignore
    }

    const found = shops.find((s) => isShopOwnedByUser(s, user));
    return found ? found.id : "all";
  });

  // Ensure selectedShopId stays valid if shops change, but don't reset manual user selections
  useEffect(() => {
    if (selectedShopId !== "all") {
      const exists = userOwnedShops.some((s) => String(s.id) === String(selectedShopId));
      if (!exists && userOwnedShops.length > 0) {
        setSelectedShopId(userOwnedShops[0].id);
      } else if (!exists) {
        setSelectedShopId("all");
      }
    }
  }, [selectedShopId, userOwnedShops]);

  const selectedMenuShopId=String((selectedShopId==="all"?userOwnedShops[0]:findVerifiedShop(selectedShopId))?.id??"");
  const selectedMenuScope=merchantMenuScope(user?.id,selectedMenuShopId);
  const visibleMenu=selectMerchantMenuSnapshot(selectedMenuScope,menuSnapshot);
  const items=visibleMenu.items;
  const isMenuLoading=visibleMenu.state==="loading";
  const [activeMenuSection, setActiveMenuSection] = useState<"list" | "form">("list");

  // Search and Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const searchInput=React.useRef<HTMLInputElement>(null);
  const customCategoryInput=React.useRef<HTMLInputElement>(null);
  const [filterCategory, setFilterCategory] = useState("All");
  const [menuPage,setMenuPage]=useState(0);

  const [editingPriceId, setEditingPriceId] = useState<number | string | null>(null);
  const [quickPrice,setQuickPrice]=useState("");
  const priceTriggerRefs=React.useRef(new Map<string,HTMLButtonElement>());
  const priceReturnFocus=React.useRef<string|null>(null);
  React.useEffect(()=>{if(editingPriceId===null&&priceReturnFocus.current!==null){priceTriggerRefs.current.get(priceReturnFocus.current)?.focus();priceReturnFocus.current=null;}},[editingPriceId]);
  const quickPriceExpected=React.useRef<{id:number|string;price:number;scope:string|null}|null>(null);
  const [quickPriceSaving,setQuickPriceSaving]=useState(false);
  const [availabilityBusyId,setAvailabilityBusyId]=useState<number|string|null>(null);
  const [customCategory,setCustomCategory]=useState(false);
  React.useEffect(()=>{if(customCategory)customCategoryInput.current?.focus();},[customCategory]);
  const [keepAdding,setKeepAdding]=useState(false);

  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const newMenuId=React.useRef<string|null>(null);
  const menuWriteInFlight=React.useRef(false);
  const editableShop=userOwnedShops.find(s=>!menuWritesUnavailable(s));
  const [formData, setFormData] = useState({
    shop_id: (selectedShopId !== "all" ? selectedShopId : userOwnedShops[0]?.id) || "",
    name: "",
    price: "",
    category: "Main Course",
    description: "",
    stock_quantity: "10",
    is_unlimited: false,
  });
  const [fieldErrors,setFieldErrors]=useState<{name?:string;price?:string;category?:string}>({});
  const [selectedDietaryTags, setSelectedDietaryTags] = useState<string[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage,setIsUploadingImage]=useState(false);
  const [removePhoto,setRemovePhoto]=useState(false);
  const photoGeneration=React.useRef(0);

  // Clean up object URL when component unmounts or image changes
  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.currentTarget.files?.[0];e.currentTarget.value="";
    if(!file||!editingItem||isSaving)return;
    if(findVerifiedShop(editingItem.shop_id)?.menu_photos_enabled!==true)return;
    const generation=++photoGeneration.current;setIsUploadingImage(true);
    try{
      const compressed=await prepareMenuPhoto(file);
      if(generation!==photoGeneration.current)return;
      const image=new File([compressed],"menu-photo.jpg",{type:"image/jpeg"});
      setImageFile(image);setImagePreview(URL.createObjectURL(image));setRemovePhoto(false);
    }catch(error){if(generation===photoGeneration.current)toast.error(error instanceof Error?error.message:"Photo could not be compressed.");}
    finally{if(generation===photoGeneration.current)setIsUploadingImage(false);}
  };

  const handleRemoveImage = () => {
    if(!editingItem||findVerifiedShop(editingItem.shop_id)?.menu_photos_enabled!==true||isSaving)return;
    ++photoGeneration.current;setIsUploadingImage(false);
    setImageFile(null);setImagePreview(null);setRemovePhoto(true);
  };

  // 1. FUSE.JS CLIENT-SIDE SEARCH INDEXING
  const fuseIndex = useMemo(() => {
    return new Fuse(items, {
      keys: [
        { name: "name", weight: 0.5 },
        { name: "description", weight: 0.3 },
        { name: "category", weight: 0.2 },
      ],
      threshold: 0.4,
      ignoreLocation: true,
    });
  }, [items]);

  const filteredItems = useMemo(() => {
    let source = items;

    if (searchTerm && searchTerm.trim().length > 0) {
      const fuseResults = fuseIndex.search(searchTerm.trim());
      source = fuseResults.map((r) => r.item);
    }

    return source.filter((item) => {
      const matchesCategory = filterCategory === "All" || item.category === filterCategory;
      return matchesCategory;
    });
  }, [items, searchTerm, fuseIndex, filterCategory]);

  const maxMenuPage=Math.max(0,Math.ceil(filteredItems.length/MENU_PAGE_SIZE)-1);
  const activeMenuPage=Math.min(menuPage,maxMenuPage);
  const pagedItems=filteredItems.slice(activeMenuPage*MENU_PAGE_SIZE,(activeMenuPage+1)*MENU_PAGE_SIZE);
  React.useEffect(()=>{setMenuPage(0)},[searchTerm,filterCategory,selectedShopId]);

  const categories = useMemo(() => ["All", ...Array.from(new Set(
    items.map(item => item.category).filter(category => Boolean(category) && category !== "All")
  ))], [items]);
  const categoryOptions=useMemo(()=>menuCategoryOptions(items.map(item=>item.category),customCategory?"":formData.category),[items,formData.category,customCategory]);
  React.useEffect(() => {
    if (visibleMenu.state==="ready"&&!categories.includes(filterCategory)) setFilterCategory("All");
  }, [categories, filterCategory,visibleMenu.state]);

  const activeMenuScope=React.useRef(selectedMenuScope);activeMenuScope.current=selectedMenuScope;
  React.useLayoutEffect(()=>{++photoGeneration.current;setImageFile(null);setImagePreview(null);setRemovePhoto(false);setIsUploadingImage(false);setEditingItem(null);setEditingPriceId(null);priceReturnFocus.current=null;quickPriceExpected.current=null;setActiveMenuSection("list");},[selectedMenuScope]);

  const handleAdd = () => {
    setFieldErrors({});setCustomCategory(false);setKeepAdding(false);
    ++photoGeneration.current;setIsUploadingImage(false);setRemovePhoto(false);
    if(!editableShop){toast.error("Menu editing is unavailable for this shop.");return;}
    newMenuId.current=crypto.randomUUID();
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setEditingItem(null);
    setSelectedDietaryTags([]);
    const defaultShop = findVerifiedShop(
      selectedShopId !== "all" ? selectedShopId : userOwnedShops[0]?.id
    );
    setFormData({
      shop_id: defaultShop?.id || "",
      name: "",
      price: "",
      category: filterCategory!=="All"?filterCategory:"Main Course",
      description: "",
      stock_quantity: "10",
      is_unlimited: false,
    });
    setImageFile(null);
    setImagePreview(null);
    setActiveMenuSection("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEdit = (item: MenuItem) => {
    setFieldErrors({});setCustomCategory(false);setKeepAdding(false);
    ++photoGeneration.current;setIsUploadingImage(false);setRemovePhoto(false);
    if(menuWritesUnavailable(findVerifiedShop(item.shop_id))){toast.error("Menu editing is unavailable for this shop.");return;}
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setEditingItem(item);
    // Prefer explicit dietary_tags array if present; fallback to legacy bracket parser
    const tags = Array.isArray(item.dietary_tags) && item.dietary_tags.length > 0
      ? item.dietary_tags
      : parseDescriptionAndTags(item.description).tags;
    setSelectedDietaryTags(tags);

    // Save description unmodified without embedded tags
    const cleanDesc = Array.isArray(item.dietary_tags) && item.dietary_tags.length > 0
      ? (item.description || "")
      : (parseDescriptionAndTags(item.description).description || item.description || "");

    const verifiedShop = findVerifiedShop(item.shop_id);

    setFormData({
      shop_id: verifiedShop?.id || "",
      name: item.name,
      price: item.price.toString(),
      category: item.category?.trim() || "Main Course",
      description: cleanDesc,
      stock_quantity: item.stock_quantity?.toString() || "10",
      is_unlimited: item.stock_quantity === null || item.stock_quantity === -1,
    });
    setImageFile(null);
    setImagePreview(item.image_url || null);
    setActiveMenuSection("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if(menuWriteInFlight.current||isUploadingImage)return;
    const shop=findVerifiedShop(formData.shop_id || editingItem?.shop_id || editableShop?.id);
    if(!shop||menuWritesUnavailable(shop)||(editingItem&&String(editingItem.shop_id)!==String(shop.id))){toast.error("Menu editing is unavailable for this shop.");return;}
    const price=Number(formData.price);
    const errors:{name?:string;price?:string;category?:string}={};
    if(!formData.name.trim())errors.name="Enter an item name.";
    if(!formData.price.trim()||!Number.isFinite(price)||price<0||price>99999.99||Math.abs(price*100-Math.round(price*100))>1e-7)errors.price="Enter a price from R0 to R99,999.99 (up to two decimals).";
    if(customCategory&&!formData.category.trim())errors.category="Enter your category name.";
    if(customCategory&&formData.category.trim().toLowerCase()==="all")errors.category="Choose a category name other than All.";
    setFieldErrors(errors);
    if(errors.name||errors.price||errors.category){document.getElementById(errors.name?"menu-item-name":errors.price?"menu-item-price":"menu-custom-category")?.focus();return;}
    const legacyTag=editingItem?.description?.match(/\[Tags:\s*([^\]]+)\]/i)?.[0];
    const description=[formData.description.trim(),legacyTag].filter(Boolean).join(" ");
    const itemId=editingItem?.id||newMenuId.current;
    if(!itemId){toast.error("Open Add item again.");return;}
    const requestScope=selectedMenuScope;menuWriteInFlight.current=true;setIsSaving(true);
    try{
      const changes={name:formData.name.trim(),price:Math.round(price*100)/100,category:formData.category.trim(),description,is_available:editingItem?editingItem.is_available:true};
      const expected=editingItem?{name:editingItem.name,price:editingItem.price,category:editingItem.category??null,description:editingItem.description??null,is_available:editingItem.is_available}:undefined;
      const textChanged=!editingItem||Object.entries(changes).some(([key,value])=>(expected as Record<string,unknown>)?.[key]!==value);
      const saved=textChanged?await MerchantApi.writeMenuItem(shop.id,itemId,editingItem?"update":"create",changes,expected):editingItem;
      if(activeMenuScope.current!==requestScope)return;
      if(editingItem&&(imageFile||removePhoto)){
        try{await MerchantApi.writeMenuPhoto(shop.id,itemId,editingItem.image_url??null,removePhoto?null:imageFile);}
        catch(error){if(activeMenuScope.current!==requestScope)return;setEditingItem(saved as unknown as MenuItem);toast.error((textChanged?"Menu details saved. ":"")+(error instanceof Error?error.message:"Photo was not confirmed. Refresh the menu before retrying."));return;}
      }
      if(activeMenuScope.current!==requestScope)return;
      toast.success(editingItem?"Item update confirmed. Menu list sync follows.":"Item added. Menu list sync follows.");setImageFile(null);setImagePreview(null);setRemovePhoto(false);
      if(!editingItem&&keepAdding){
        newMenuId.current=crypto.randomUUID();setCustomCategory(false);setFieldErrors({});
        // Confirmed save retains shop/category, clears item-specific values for next entry.
        setFormData(prev=>({...prev,name:"",price:"",description:""}));
        document.getElementById("menu-item-name")?.focus();
      }else{newMenuId.current=null;setActiveMenuSection("list");}

    }catch(error){if(activeMenuScope.current===requestScope)toast.error(error instanceof Error?error.message:"Menu save was not confirmed. Refresh before retrying.");}
    finally{menuWriteInFlight.current=false;setIsSaving(false);}
  };

  const toggleAvailability = async (item: MenuItem) => {
    if(menuWriteInFlight.current)return;
    const shop=findVerifiedShop(item.shop_id);
    if(!shop||menuWritesUnavailable(shop)){toast.error("Menu editing is unavailable for this shop.");return;}
    const requestScope=selectedMenuScope;menuWriteInFlight.current=true;setAvailabilityBusyId(item.id);
    try{
      await MerchantApi.writeMenuItem(shop.id,item.id,"update",{is_available:!item.is_available},{is_available:item.is_available});
      if(activeMenuScope.current!==requestScope)return;
      toast.success(item.is_available?"Item hidden. Menu list sync follows.":"Item available. Menu list sync follows.");
    }catch(error){if(activeMenuScope.current===requestScope)toast.error(error instanceof Error?error.message:"Availability was not confirmed.");}
    finally{menuWriteInFlight.current=false;setAvailabilityBusyId(null);}
  };

  const handleQuickPriceUpdate = async (itemId: number | string, newPriceStr: string) => {
    if(menuWriteInFlight.current)return;
    const item=items.find(i=>i.id===itemId);
    const shop=findVerifiedShop(item?.shop_id);
    const val=Number(newPriceStr);
    const original=quickPriceExpected.current;
    if(!original||original.id!==itemId||original.scope!==selectedMenuScope||item?.price!==original.price){toast.error("Price changed. Close and reopen the editor.");return;}
    if(!item||!shop||menuWritesUnavailable(shop)||!newPriceStr.trim()||!Number.isFinite(val)||val<0||val>99999.99||Math.abs(val*100-Math.round(val*100))>1e-7){toast.error("Enter a valid price.");return;}
    const requestScope=selectedMenuScope;menuWriteInFlight.current=true;setQuickPriceSaving(true);
    try{
      await MerchantApi.writeMenuItem(shop.id,item.id,"update",{price:Math.round(val*100)/100},{price:original.price});
      if(activeMenuScope.current!==requestScope)return;
      toast.success("Price updated. Menu list sync follows.");priceReturnFocus.current=String(itemId);setEditingPriceId(null);
    }catch(error){if(activeMenuScope.current===requestScope)toast.error(error instanceof Error?error.message:"Price was not confirmed.");}
    finally{menuWriteInFlight.current=false;setQuickPriceSaving(false);}
  };

  // Render Card Component for each item
  const renderItemCard = (item: MenuItem) => {
    const isLowStock =
      item.stock_quantity !== null &&
      item.stock_quantity !== undefined &&
      item.stock_quantity !== -1 &&
      (item.stock_quantity || 0) < 5;


    return (
      <div
        key={item.id}
        className={cn(
          "group relative min-w-0 bg-surface-container-lowest rounded-le-card overflow-hidden shadow-xs hover:shadow-lg transition-shadow motion-reduce:transition-none duration-200 border flex flex-col justify-between h-full p-[15px]",
          isLowStock
            ? "border-red-500/30 bg-red-500/[0.01]"
            : "border-outline-variant/10"
        )}
      >

        <div className="relative h-36 -mx-2 -mt-2 bg-surface-container rounded-le-inner flex items-center justify-center overflow-hidden shrink-0">
          <MerchantPhoto
            src={isPlaceholderImage(item.image_url) ? "" : getOptimizedCloudinaryUrl(item.image_url)}
            alt={item.name}
            kind="food"
            className={cn(
              "group-hover:scale-105 transition-transform duration-500",
              !item.is_available && "grayscale opacity-50"
            )}
          />
          {(!item.is_available || item.stock_quantity === 0) && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-xs">
              <span className="bg-error text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg">
                {!item.is_available ? "Unavailable" : "Out of Stock"}
              </span>
            </div>
          )}
          <div className={cn("absolute top-0.5 right-1 max-w-[calc(100%-8px)] text-[#9a3412] dark:text-orange-200 font-bold tabular-nums text-[13px] z-30", editingPriceId===item.id?"rounded-le-compact bg-surface/95 backdrop-blur-md shadow-xs top-2 right-2":"")}>
            {editingPriceId===item.id?(
              <div role="group" aria-label="Quick price editor" className="flex items-center gap-1 p-1">
                <input type="number" inputMode="decimal" step="0.01" min="0" max="99999.99" autoFocus aria-label={`New price for ${item.name}`} className="w-[84px] min-h-[44px] rounded-le-inner bg-surface-container-low border border-outline-variant px-2 text-[16px] font-semibold text-on-surface outline-none focus:border-primary" value={quickPrice} disabled={quickPriceSaving}
                  onChange={e=>setQuickPrice(e.target.value)}
                  onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void handleQuickPriceUpdate(item.id,quickPrice)}else if(e.key==="Escape"&&!quickPriceSaving){priceReturnFocus.current=String(item.id);setEditingPriceId(null)}}}/>
                <button type="button" disabled={quickPriceSaving} onClick={()=>void handleQuickPriceUpdate(item.id,quickPrice)} aria-label="Save price" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-le-inner bg-primary text-on-primary"><Check size={20} aria-hidden="true"/></button>
                <button type="button" disabled={quickPriceSaving} onClick={()=>{priceReturnFocus.current=String(item.id);setEditingPriceId(null);}} aria-label="Cancel price edit" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-le-inner bg-surface-container-high text-on-surface"><X size={18} aria-hidden="true"/></button>
              </div>
            ):menuWritesUnavailable(findVerifiedShop(item.shop_id))?(
              <span className="le-compact-static bg-surface/95 shadow-xs mt-2 mr-1">R {Number(item.price||0).toFixed(2)}</span>
            ):(
              <button ref={node=>{if(node)priceTriggerRefs.current.set(String(item.id),node);else priceTriggerRefs.current.delete(String(item.id));}} type="button" aria-label={`Edit price for ${item.name}, R ${Number(item.price||0).toFixed(2)}`} onClick={()=>{quickPriceExpected.current={id:item.id,price:item.price,scope:selectedMenuScope};setQuickPrice(String(item.price));setEditingPriceId(item.id)}} className="le-compact-target font-bold"><span className="le-compact-visual bg-surface/95 shadow-xs">R {Number(item.price||0).toFixed(2)}</span></button>
            )}
          </div>
        </div>

        <div className="mt-3 flex-1 flex flex-col justify-between space-y-2">
          <div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 mb-1">
              <span className="text-[12px] font-semibold text-primary/90 [overflow-wrap:anywhere]">
                {item.category || "General"}
              </span>
              <button
                onClick={() => toggleAvailability(item)}
                disabled={menuWritesUnavailable(findVerifiedShop(item.shop_id))||availabilityBusyId===item.id}
                aria-busy={availabilityBusyId===item.id}
                className={cn(
                  "le-compact-target shrink-0 text-[12px] font-semibold",
                  item.is_available ? "text-emerald-700 dark:text-emerald-300" : "text-zinc-700 dark:text-zinc-300"
                )}
              >
                <span className={cn("le-compact-visual",item.is_available?"bg-emerald-500/15":"bg-zinc-500/15")}>{availabilityBusyId===item.id?"Saving…":item.is_available ? "Available" : "Hidden"}</span>
              </button>
            </div>

            <h4 className="font-bold text-[16px] leading-snug text-on-surface [overflow-wrap:anywhere]">{item.name}</h4>
            {item.description?.trim()&&<p className="text-[13px] leading-relaxed font-medium text-on-surface-variant line-clamp-2 mt-1 [overflow-wrap:anywhere]">
              {item.dietary_tags?.length?item.description:parseDescriptionAndTags(item.description).description||item.description}
            </p>}
            {item.dietary_tags && item.dietary_tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {item.dietary_tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-semibold [overflow-wrap:anywhere] px-2 py-1 rounded-le-tag bg-surface-container-high text-on-surface-variant"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {userOwnedShops.length > 1 && (
              <div className="flex items-center gap-1 mt-2 text-xs font-semibold text-on-surface-variant bg-surface-container-high/60 px-2 py-0.5 rounded-le-tag w-fit">
                <Store size={10} className="text-primary" />
                <span>{shops.find((s) => String(s.id) === String(item.shop_id))?.name || `Store #${item.shop_id}`}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center pt-2 border-t border-outline-variant/10">
            <button
              onClick={() => handleEdit(item)}
              disabled={menuWritesUnavailable(findVerifiedShop(item.shop_id))}
              className="min-h-11 text-left text-[13px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Edit item
            </button>
            <span className="text-[12px] text-right tabular-nums font-medium text-on-surface-variant">
              Stock: {item.stock_quantity == null ? "Not tracked" : item.stock_quantity === -1 ? "∞" : item.stock_quantity}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full space-y-6">
      {activeMenuSection==="list"&&<p className="text-xs text-on-surface-variant" role="status">{editableShop?(editableShop.menu_photos_enabled===true?"Edit items, prices, availability and photos. Stock and dietary editing are not available yet.":"Edit items, prices and availability. Photos, stock and dietary editing are not available yet."):"Menu is read-only until secure menu editing is enabled for your shop."}</p>}
      {visibleMenu.state==="failed" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low p-3">
          <p className="text-sm font-semibold text-error">Menu could not be verified. Check your connection and try again.</p>
          <button type="button" onClick={onRetryMenu} className="min-h-[44px] rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">
            Retry menu
          </button>
        </div>
      )}
      {/* Background Revalidating Indicator */}
      {isBackgroundSyncing && (
        <div className="flex items-center justify-between p-2.5 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-on-surface-variant text-[13px] font-semibold">
          <div className="flex items-center gap-2">
            <RotateCw size={14} className="motion-safe:animate-spin text-on-surface-variant" />
            <span>Checking menu…</span>
          </div>

        </div>
      )}

      {/* Header and Controls: list only, to keep editing focused. */}
      {activeMenuSection==="list"&&<div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-1 py-2">
        <div>
          <h2 className="text-xl font-extrabold text-on-surface flex items-center gap-2">
            <UtensilsCrossed size={22} className="text-primary" />
            <span>Menu</span>
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">
            Manage food, prices and availability.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={handleAdd}
            disabled={!editableShop || visibleMenu.state!=="ready"}
            className="min-h-[44px] flex-1 sm:flex-none px-4 py-2.5 rounded-[14px] bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:bg-primary/90 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Add item</span>
          </button>
        </div>
      </div>}

      {/* Multi-Store Switcher (if merchant has more than 1 store) */}
      {activeMenuSection==="list"&&userOwnedShops.length > 1 && (
        <div className="flex items-center gap-2 p-2 bg-surface-container-lowest rounded-2xl border border-outline-variant/15 overflow-x-auto">
          <div className="flex items-center gap-1.5 px-2 text-xs font-bold text-on-surface-variant shrink-0">
            <Store size={14} className="text-primary" />
            <span>Store Filter:</span>
          </div>
          <button
            onClick={() => {
              setSelectedShopId("all");
              try {
                localStorage.setItem("localeats_selected_menu_shop_id", "all");
              } catch {
                // ignore
              }
            }}
            className={cn(
              "min-h-11 px-3 py-1.5 rounded-le-capsule text-xs font-bold shrink-0 transition-colors motion-reduce:transition-none cursor-pointer",
              selectedShopId === "all"
                ? "bg-primary text-on-primary shadow-xs"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
            )}
          >
            All My Stores ({items.length})
          </button>
          {userOwnedShops.map((shop) => (
            <button
              key={shop.id}
              onClick={() => {
                setSelectedShopId(shop.id);
                try {
                  localStorage.setItem("localeats_selected_menu_shop_id", String(shop.id));
                } catch {
                  // ignore
                }
              }}
              className={cn(
                "min-h-11 px-3 py-1.5 rounded-le-capsule text-xs font-bold shrink-0 transition-colors motion-reduce:transition-none cursor-pointer flex items-center gap-1.5",
                String(selectedShopId) === String(shop.id)
                  ? "bg-primary text-on-primary shadow-xs"
                  : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
              )}
            >
              <span>{shop.name}</span>
              <span className="text-[10px] opacity-75 font-mono">#{shop.id}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main List View */}
      {activeMenuSection === "list" && (
        <div className="space-y-4">
          {/* Fuse.js Instant Search Bar & Filters */}
          <div className="bg-surface-container-lowest p-4 rounded-le-surface border border-outline-variant/15 space-y-3">
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-3.5 text-on-surface-variant/60" />
              <input
                type="text"
                ref={searchInput}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search by name, description or category"
                placeholder="Search menu"
                className="w-full min-h-[44px] pl-10 pr-12 py-3 rounded-full bg-surface-container-low border border-outline-variant/20 text-sm font-semibold text-on-surface outline-none focus:ring-2 focus:ring-primary/40"
              />
              {searchTerm&&<button type="button" aria-label="Clear search" className="absolute right-1 top-0 min-h-[44px] min-w-[44px] grid place-items-center rounded-full text-on-surface-variant" onClick={()=>{setSearchTerm("");searchInput.current?.focus();}}><X size={18}/></button>}
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  aria-pressed={filterCategory===cat}
                  className={cn(
                    "le-merchant-filter le-compact-target text-[13px] font-semibold shrink-0",
                    filterCategory === cat ? "text-[#9a3412] dark:text-orange-200" : "text-on-surface-variant"
                  )}
                >
                  <span className={cn("le-compact-visual max-w-[12rem] truncate",filterCategory === cat?"bg-primary/10 dark:bg-primary/20":"bg-surface-container-low")}>{cat}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Item Count and Bulk Actions Bar */}
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-bold text-on-surface-variant">
              {visibleMenu.state==="ready"?`${filteredItems.length?activeMenuPage*MENU_PAGE_SIZE+1:0}–${Math.min(filteredItems.length,(activeMenuPage+1)*MENU_PAGE_SIZE)} of ${filteredItems.length} items`:visibleMenu.state==="failed"?"Menu unavailable":"Checking menu…"}
            </span>

          </div>

          {/* Render Items with Virtualization or Responsive Grid */}
          {isMenuLoading ? (
            <div className="py-20 text-center space-y-3 bg-surface-container-lowest rounded-3xl border border-outline-variant/15">
              <RotateCw size={32} className="animate-spin text-primary mx-auto" />
              <p className="text-xs font-bold text-on-surface-variant">Loading menu…</p>
            </div>
          ) : visibleMenu.state==="failed" ? null : filteredItems.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-surface-container-lowest rounded-3xl border border-outline-variant/15 p-6">
              <UtensilsCrossed size={40} className="text-on-surface-variant/40 mx-auto" />
              <h3 className="font-extrabold text-base text-on-surface">
                {searchTerm
                  ? "No matching menu items"
                  : selectedShopId === "all"
                  ? "No menu items found across your stores"
                  : `No menu items found in "${shops.find((s) => String(s.id) === String(selectedShopId))?.name || `Store #${selectedShopId}`}"`}
              </h3>
              <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                {searchTerm
                  ? "No items match your search query."
                  : "Start adding items or switch stores to view other inventory."}
              </p>
              {userOwnedShops.length > 1 && selectedShopId !== "all" && (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => {
                      setSelectedShopId("all");
                      try {
                        localStorage.setItem("localeats_selected_menu_shop_id", "all");
                      } catch {
                        // ignore
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/20 transition-all cursor-pointer"
                  >
                    View All Stores
                  </button>
                  {userOwnedShops
                    .filter((s) => String(s.id) !== String(selectedShopId))
                    .map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setSelectedShopId(s.id);
                          try {
                            localStorage.setItem("localeats_selected_menu_shop_id", String(s.id));
                          } catch {
                            // ignore
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold hover:bg-surface-container-highest transition-all cursor-pointer"
                      >
                        Switch to {s.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 min-w-0">
              {pagedItems.map((item) => renderItemCard(item))}
            </div>
            {maxMenuPage>0&&<nav aria-label="Menu pages" className="flex flex-wrap justify-between items-center gap-2 rounded-xl border border-outline-variant/15 p-2">
              <button type="button" disabled={activeMenuPage===0} onClick={()=>setMenuPage(activeMenuPage-1)} className="min-h-11 px-3 font-semibold text-sm text-primary disabled:opacity-40">Previous</button>
              <span className="text-[12px] font-semibold text-on-surface-variant">Page {activeMenuPage+1} of {maxMenuPage+1}</span>
              <button type="button" disabled={activeMenuPage===maxMenuPage} onClick={()=>setMenuPage(activeMenuPage+1)} className="min-h-11 px-3 font-semibold text-sm text-primary disabled:opacity-40">Next</button>
            </nav>}
            </>
          )}
        </div>
      )}

      {/* Form View */}
      {activeMenuSection === "form" && (
        <form onSubmit={handleSave} noValidate className="bg-surface-container-lowest p-4 sm:p-6 rounded-le-surface border border-outline-variant/30 space-y-4">
          <h3 className="text-xl font-extrabold text-on-surface flex items-center gap-2">
            <UtensilsCrossed size={22} className="text-primary" />
            <span>{editingItem ? "Edit item" : "Add item"}</span>
          </h3>

          <div className="space-y-4">
            {userOwnedShops.length > 1 && (
              <div>
                <label className="block text-sm font-bold text-on-surface mb-1 flex items-center gap-1.5">
                  <Store size={14} className="text-primary" />
                  <span>Assign to Store</span>
                </label>
                <select
                  value={formData.shop_id}
                  onChange={(e) => setFormData({ ...formData, shop_id: e.target.value })}
                  className="w-full bg-surface-container-high border-none rounded-xl px-4 py-3 text-on-surface focus:ring-2 focus:ring-primary outline-none text-xs font-bold"
                >
                  {userOwnedShops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (ID: {s.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="menu-item-name" className="block text-sm font-bold text-on-surface mb-1.5">Item name</label>
              <input
                id="menu-item-name"
                type="text"
                required
                aria-invalid={!!fieldErrors.name}
                aria-describedby={fieldErrors.name?"menu-item-name-error":undefined}
                value={formData.name}
                onChange={(e) => {setFormData({ ...formData, name: e.target.value });setFieldErrors(prev=>({...prev,name:undefined}));}}
                className="le-menu-input"
                placeholder="e.g. Classic Kota"
              />
              {fieldErrors.name&&<p id="menu-item-name-error" role="alert" className="text-xs font-semibold text-error mt-1">{fieldErrors.name}</p>}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="menu-item-price" className="block text-sm font-bold text-on-surface mb-1.5">Price (R)</label>
                <input
                  id="menu-item-price"
                  type="number"
                  inputMode="decimal"
                  required
                  step="0.01"
                  min="0"
                  max="99999.99"
                  aria-invalid={!!fieldErrors.price}
                  aria-describedby={fieldErrors.price?"menu-item-price-error":undefined}
                  value={formData.price}
                  onChange={(e) => {setFormData({ ...formData, price: e.target.value });setFieldErrors(prev=>({...prev,price:undefined}));}}
                  className="le-menu-input"
                  placeholder="0.00"
                />
                {fieldErrors.price&&<p id="menu-item-price-error" role="alert" className="text-xs font-semibold text-error mt-1">{fieldErrors.price}</p>}
              </div>
              <div>
                <label htmlFor="menu-item-category" className="block text-sm font-bold text-on-surface mb-1.5">Category</label>
                <select id="menu-item-category" aria-invalid={!!fieldErrors.category} aria-describedby={fieldErrors.category?"menu-category-error":undefined} value={customCategory?CUSTOM_MENU_CATEGORY:menuCategoryValue(formData.category)} onChange={e=>{
                  const value=e.target.value;setFieldErrors(prev=>({...prev,category:undefined}));
                  setCustomCategory(value===CUSTOM_MENU_CATEGORY);
                  setFormData(prev=>({...prev,category:value===CUSTOM_MENU_CATEGORY?"":value.slice("category:".length)}));
                }} className="le-menu-input">
                  {!formData.category&&!customCategory&&<option value="category:">Choose category</option>}
                  {categoryOptions.existing.length>0&&<optgroup label="Your menu categories">{categoryOptions.existing.map(cat=><option key={cat} value={menuCategoryValue(cat)}>{cat}</option>)}</optgroup>}
                  <optgroup label="Common categories">{categoryOptions.suggestions.map(cat=><option key={cat} value={menuCategoryValue(cat)}>{cat}</option>)}</optgroup>
                  <option value={CUSTOM_MENU_CATEGORY}>Other — add category</option>
                </select>
                {customCategory&&<div className="mt-3"><label htmlFor="menu-custom-category" className="block text-sm font-semibold text-on-surface mb-1.5">New category</label><input ref={customCategoryInput} id="menu-custom-category" value={formData.category} onChange={e=>{setFormData(prev=>({...prev,category:e.target.value}));setFieldErrors(prev=>({...prev,category:undefined}));}} placeholder="e.g. Family meals" aria-invalid={!!fieldErrors.category} aria-describedby={fieldErrors.category?"menu-category-error":undefined} className="le-menu-input"/></div>}
                {fieldErrors.category&&<p id="menu-category-error" role="alert" className="text-xs font-semibold text-error mt-1">{fieldErrors.category}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="menu-item-description" className="block text-sm font-bold text-on-surface mb-1.5">Description <span className="text-on-surface-variant font-medium text-xs">(optional)</span></label>
              <textarea
                id="menu-item-description"
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="le-menu-input resize-y"
                placeholder="Describe this item..."
              />
            </div>

            <details className="rounded-le-compact border border-outline-variant/30 p-3 space-y-3">
              <summary className="min-h-[44px] content-center cursor-pointer text-sm font-semibold text-on-surface focus-visible:outline-2 focus-visible:outline-primary">Photo and other details</summary>
            {/* Photo Upload with Cloudinary direct integration */}
            <div>
              <label className="block text-sm font-bold text-on-surface mb-1.5">
                Item Photo
              </label>
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="relative w-32 h-32 rounded-le-inner bg-surface-container-high border-2 border-dashed border-outline-variant/30 flex items-center justify-center overflow-hidden shrink-0">
                  {imagePreview && !isPlaceholderImage(imagePreview) ? (
                    <>
                      <MerchantPhoto
                        src={imagePreview.startsWith("blob:") ? imagePreview : getOptimizedCloudinaryUrl(imagePreview)}
                        alt="Item preview"
                        kind="food"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        disabled={!editingItem||findVerifiedShop(editingItem.shop_id)?.menu_photos_enabled!==true||isSaving||isUploadingImage}
                        className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-black/80 text-white rounded-full transition-all cursor-pointer shadow-md"
                        title="Remove photo"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-on-surface-variant/50 p-2 text-center">
                      <ImageIcon size={28} className="mb-1" />
                      <span className="text-[10px] font-semibold">No Image</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-xs font-bold rounded-xl cursor-pointer transition-all border border-outline-variant/20">
                    <Upload size={16} className="text-primary" />
                    <span>{imagePreview ? "Change Photo" : "Upload Photo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                      disabled={!editingItem||findVerifiedShop(editingItem.shop_id)?.menu_photos_enabled!==true||isSaving||isUploadingImage}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-on-surface-variant leading-relaxed">
                    {!editingItem ? "Save the new item first, then add a photo." : findVerifiedShop(editingItem.shop_id)?.menu_photos_enabled!==true ? "Photo changes are unavailable until secure compressed uploads are activated." : isUploadingImage ? "Compressing photo…" : "JPEG, PNG or WebP. Photos are compressed to 64 KB before saving."}
                  </p>
                  {imageFile && (
                    <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      ✓ Ready to upload: {imageFile.name} ({(imageFile.size / 1024).toFixed(1)} KB)
                    </p>
                  )}
                </div>
              </div>
            </div>

            {selectedDietaryTags.length>0&&<div className="space-y-1">
              <p className="text-xs font-semibold text-on-surface-variant">Existing dietary information</p>
              <p className="text-sm font-medium text-on-surface">{selectedDietaryTags.join(" · ")}</p>
            </div>}
            {editingItem&&editingItem.stock_quantity!=null&&<p className="text-xs text-on-surface-variant">Existing stock: {editingItem.stock_quantity===-1?"Unlimited":editingItem.stock_quantity}</p>}
            </details>
          </div>

          {!editingItem&&<label className="min-h-[44px] flex items-center gap-3 text-sm font-semibold text-on-surface cursor-pointer"><input type="checkbox" className="size-5 accent-primary" checked={keepAdding} onChange={e=>setKeepAdding(e.target.checked)}/>Add another after saving</label>}
          <div className="flex justify-end gap-3 pt-4 border-t border-outline-variant/30 mt-6">
             <button
                type="button"
                onClick={() => setActiveMenuSection("list")}
                disabled={isSaving||isUploadingImage}
                className="min-h-[44px] px-4 py-2.5 bg-surface-container-high text-on-surface font-bold text-sm rounded-xl hover:bg-surface-container-highest cursor-pointer disabled:opacity-50"
             >
                Cancel
             </button>
             <button
                type="submit"
                disabled={isSaving||isUploadingImage}
                className="min-h-[44px] px-4 py-2.5 bg-primary text-on-primary font-bold text-sm rounded-xl hover:bg-primary/90 cursor-pointer disabled:opacity-70 flex items-center gap-2"
             >
                {isSaving ? (
                  <>
                    <RotateCw className="w-4 h-4 motion-safe:animate-spin" />
                    <span>{isUploadingImage ? "Preparing photo…" : "Saving…"}</span>
                  </>
                ) : (
                  editingItem ? "Save changes" : "Save item"
                )}
             </button>
          </div>
        </form>
      )}

    </div>
  );
};

export default MenuManagement;
