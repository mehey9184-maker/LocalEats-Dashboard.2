import React from "react";
import { Store, MapPin, Phone, Instagram, Facebook, AlertCircle, MessageCircle, ImageIcon, Clock } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Shop } from "../types";
import { LeafletMap } from "./LeafletMap";
import { shopCategoryOptions } from "../utils/shopCategories";
import { MerchantPhoto } from "./MerchantPhoto";

function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

export interface ShopProfileProps { shop: Shop; }

export const ShopProfile: React.FC<ShopProfileProps> = ({ shop }) => {
  // Display the API-provided record without inventing missing profile fields.
  const formData = {
    name: shop.name ?? "", description: shop.description ?? "",
    location: shop.location ?? shop.address ?? "", city: shop.city ?? "",
    category: shop.category ?? "", phone: shop.phone ?? "", email: shop.email ?? "",
    instagram: shop.instagram ?? "", facebook: shop.facebook ?? "",
    whatsapp: shop.whatsapp ?? "", logo_url: shop.logo_url ?? "",
  };
  const operatingHours = {
    open: shop.opening_time ?? shop.operating_hours?.open ?? "",
    close: shop.closing_time ?? shop.operating_hours?.close ?? "",
  };
  const lat = shop.latitude ?? shop.lat;
  const lng = shop.longitude ?? shop.lng;
  const recordedPin = typeof lat === "number" && Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    typeof lng === "number" && Number.isFinite(lng) && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)
    ? { lat, lng } : null;
  return (
    <div className="space-y-6 md:space-y-8 pb-24 md:pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl md:text-3xl font-headline font-bold text-on-surface tracking-tight">
            Storefront Profile
          </h2>
          <p className="text-xs md:text-sm text-on-surface-variant font-medium">
            Read-only. View recorded shop details. Editing is unavailable until verified saving is supported.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "px-3 md:px-4 py-1.5 md:py-2 rounded-2xl text-[10px] md:text-xs font-bold uppercase tracking-widest flex items-center gap-2",
              shop.is_active === true
              ? "bg-emerald-100 text-emerald-600"
                : "bg-error/10 text-error",
            )}
          >
            <div
              className={cn(
                "w-1.5 md:w-2 h-1.5 md:h-2 rounded-full",
                shop.is_active === true ? "bg-emerald-500" : "bg-error",
              )}
            />
            {shop.is_active === true ? "Recorded: active" : shop.is_active === false ? "Recorded: inactive" : "Availability not recorded"}
          </div>
        </div>
      </header>

      <form
        aria-label="Read-only storefront"
        onSubmit={(event) => event.preventDefault()}
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8"
      >
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-surface-container-lowest p-5 md:p-8 rounded-2xl md:rounded-[2rem] border border-outline-variant/10 shadow-sm space-y-6">
            <h3 className="text-base md:text-lg font-semibold flex items-center gap-2">
              <Store size={18} className="text-primary md:w-5 md:h-5" />
              Basic Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Primary Location (City / Township)
                </label>
                <select disabled
                  className="w-full min-h-11 md:min-h-12 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm md:text-base font-bold text-on-surface"
                  aria-label="Primary Location (City / Township)" value={formData.city}
                >
                  <option value="">Not recorded</option>
                  <option value="Tembisa">Tembisa</option>
                  <option value="Kaalfontein">Kaalfontein</option>
                  <option value="Ivory Park">Ivory Park</option>
                  <option value="Ebony Park">Ebony Park</option>
                  <option value="Clayville">Clayville</option>
                  <option value="Rabie Ridge">Rabie Ridge</option>
                  <option value="Midrand">Midrand</option>
                  <option value="Kempton Park">Kempton Park</option>
                  <option value="Johannesburg">Johannesburg</option>
                  <option value="Pretoria">Pretoria</option>
                  <option value="Cape Town">Cape Town</option>
                  {formData.city && !["Tembisa", "Kaalfontein", "Ivory Park", "Ebony Park", "Clayville", "Rabie Ridge", "Midrand", "Kempton Park", "Johannesburg", "Pretoria", "Cape Town"].includes(formData.city) && (
                    <option value={formData.city}>{formData.city}</option>
                  )}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Shop Name
                </label>
                <input readOnly
                  className="w-full min-h-11 md:min-h-12 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm md:text-base font-bold text-on-surface"
                  aria-label="Shop Name" value={formData.name}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Category
                </label>
                <select disabled
                  className="w-full min-h-11 md:min-h-12 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm md:text-base"
                  aria-label="Category" value={shopCategoryOptions.some(option => option !== "Other" && option === formData.category) ? formData.category : "Other"}
                >
                  {shopCategoryOptions.map(option => <option key={option}>{option}</option>)}
                </select>
                {!shopCategoryOptions.some(option => option !== "Other" && option === formData.category) && (
                  <input aria-label="Other category" maxLength={100} value={formData.category} placeholder="Not recorded" readOnly className="w-full min-h-11 px-4 rounded-xl bg-surface-container-low text-sm" />
                )}
              </div>
              <div className="space-y-2 opacity-50 grayscale pointer-events-none">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Unique Shop ID
                </label>
                <div className="w-full min-h-11 md:min-h-12 px-4 rounded-xl bg-surface-container-low flex items-center text-xs font-mono">
                  #LE-SHP-{shop.id}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                Description
              </label>
              <textarea readOnly
                className="w-full p-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all min-h-[80px] md:min-h-[100px] text-sm md:text-base"
                aria-label="Description" value={formData.description}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Location Address
                </label>
                <button
                  type="button"
                  disabled
                  className="text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10 px-2 py-1 rounded-full transition-colors flex items-center gap-1"
                >
                  <MapPin size={12} />
                  Update Map Pin
                </button>
              </div>
              <div className="relative">
                <MapPin
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant/40 md:w-[18px] md:h-[18px]"
                />
                <input readOnly
                  className="w-full min-h-11 md:min-h-12 pl-10 md:pl-12 pr-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm md:text-base"
                  aria-label="Location Address" value={formData.location}
                  placeholder="Not recorded"
                />
              </div>
              {recordedPin ? (
                <div className="mt-4 rounded-2xl overflow-hidden border border-outline-variant/10 h-48 md:h-64 bg-surface-container-low relative group z-0">
                  <LeafletMap center={recordedPin} zoom={13} deliveryRadiusEnabled={false} />
                </div>
              ) : (
                <p role="status" className="text-xs text-on-surface-variant">No valid shop coordinates recorded.</p>
              )}
              <p className="text-xs text-on-surface-variant">Recorded location only. Pickup eligibility is not verified here.</p>
            </div>
          </section>

          <section className="bg-surface-container-lowest p-5 md:p-8 rounded-2xl md:rounded-[2rem] border border-outline-variant/10 shadow-sm space-y-6">
            <h3 className="text-base md:text-lg font-bold flex items-center gap-2">
              <Phone size={18} className="text-primary md:w-5 md:h-5" />
              Contact & Socials
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="space-y-2">
                <label className="flex items-center justify-between text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  <span>Phone Number</span>
                  {!formData.phone && (
                    <span className="flex items-center gap-1 text-[10px] text-error ">
                      <AlertCircle size={10} /> Missing
                    </span>
                  )}
                </label>
                <input readOnly
                  className={cn(
                    "w-full min-h-11 md:min-h-12 px-4 rounded-xl border-none focus:ring-2 transition-all text-sm md:text-base font-bold text-on-surface",
                    !formData.phone ? "bg-error/5 ring-1 ring-error/20" : "bg-surface-container-low focus:ring-primary/40"
                  )}
                  aria-label="Phone Number" value={formData.phone}
                  placeholder="Not recorded"
                />
                <p className="text-[10px] text-on-surface-variant/60 ml-1 italic font-medium">Recorded shop phone.</p>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Email Address
                </label>
                <input readOnly
                  className="w-full min-h-11 md:min-h-12 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm md:text-base font-bold text-on-surface"
                  aria-label="Email Address" value={formData.email}
                />
                <p className="text-[10px] text-on-surface-variant/60 ml-1 italic font-medium">Recorded business email.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1 flex items-center gap-1">
                  <Instagram size={12} /> Instagram
                </label>
                <input readOnly
                  placeholder="@username"
                  className="w-full h-10 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm font-bold text-on-surface"
                  aria-label="Instagram" value={formData.instagram}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1 flex items-center gap-1">
                  <Facebook size={12} /> Facebook
                </label>
                <input readOnly
                  placeholder="page name"
                  className="w-full h-10 px-4 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 transition-all text-sm font-bold text-on-surface"
                  aria-label="Facebook" value={formData.facebook}
                />
              </div>
              <div className="space-y-2">
                <label className="flex items-center justify-between text-[10px] md:text-xs font-primary ml-1 font-black uppercase">
                  <span className="flex items-center gap-1 text-primary"><MessageCircle size={12} /> WhatsApp</span>
                  {!formData.whatsapp && (
                    <span className="flex items-center gap-1 text-[10px] text-error ">
                      <AlertCircle size={10} /> Not recorded
                    </span>
                  )}
                </label>
                <input readOnly
                  placeholder="WhatsApp number"
                  className={cn(
                    "w-full h-10 px-4 rounded-xl border focus:ring-2 transition-all text-sm font-black text-on-surface",
                    !formData.whatsapp ? "bg-error/5 border-error/50 ring-error/20" : "bg-primary/5 border-primary/20 focus:ring-primary/40"
                  )}
                  aria-label="WhatsApp" value={formData.whatsapp}
                />
                <p className="text-[10px] text-primary/60 ml-1 italic font-bold">Recorded WhatsApp number.</p>
              </div>
            </div>
          </section>

          {/* Operating Hours Section */}
          <section className="bg-surface-container-lowest p-5 md:p-8 rounded-2xl md:rounded-[2rem] border border-outline-variant/10 shadow-sm space-y-6">
            <h3 className="text-base md:text-lg font-semibold flex items-center gap-2">
              <Clock size={18} className="text-primary md:w-5 md:h-5" />
              Operating Hours
            </h3>
            <p className="text-xs text-on-surface-variant">
              Recorded operating hours only. These do not confirm that ordering is enabled.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Opening Time
                </label>
                <input readOnly
                  type="time"
                  className="w-full h-10 px-4 rounded-xl bg-surface-container-low border border-outline-variant/20 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 outline-none transition-all text-sm font-bold text-on-surface cursor-pointer"
                  aria-label="Opening Time" value={operatingHours.open}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Closing Time
                </label>
                <input readOnly
                  type="time"
                  className="w-full h-10 px-4 rounded-xl bg-surface-container-low border border-outline-variant/20 focus:border-primary/40 focus:ring-2 focus:ring-primary/20 outline-none transition-all text-sm font-bold text-on-surface cursor-pointer"
                  aria-label="Closing Time" value={operatingHours.close}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {/* Live Preview Card */}
          <div className="bg-surface-container-lowest p-6 rounded-[2rem] border border-outline-variant/10 shadow-sm overflow-hidden hidden lg:block">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60 mb-4 ml-1">
              Storefront Card Preview
            </h3>
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-surface-container-low mb-4 shadow-inner">
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-primary/10" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3">
                <div className="w-12 h-12 rounded-xl bg-white shadow-lg shrink-0 overflow-hidden flex items-center justify-center">
                  <MerchantPhoto src={formData.logo_url} alt={formData.name || "Shop"} kind="shop" compact />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-white font-semibold text-lg leading-tight truncate">
                    {formData.name || "Shop Name"}
                  </h4>
                  <div className="flex items-center gap-1 text-white/70 text-[10px] truncate">
                    <MapPin size={10} />
                    {formData.location || "Location"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled
                  className="px-3 py-1 bg-primary text-white text-[10px] font-bold rounded-full shadow-lg hover:bg-primary/90 transition-colors"
                >
                  Follow
                </button>
              </div>
            </div>
            <p className="text-[10px] text-on-surface-variant text-center italic leading-tight">
              Illustrative card using recorded fields. This is not a live customer listing.
            </p>
          </div>

          <section className="bg-surface-container-lowest p-5 md:p-8 rounded-2xl md:rounded-[2rem] border border-outline-variant/10 shadow-sm space-y-6">
            <h3 className="text-base md:text-lg font-semibold flex items-center gap-2">
              <ImageIcon size={18} className="text-primary md:w-5 md:h-5" />
              Visuals
            </h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] md:text-xs font-bold uppercase text-on-surface-variant/60 ml-1">
                  Shop Logo
                </label>
                <div className="relative group">
                  <div className="w-16 md:w-24 h-16 md:h-24 rounded-2xl bg-surface-container-low overflow-hidden border-2 border-dashed border-outline-variant/20 flex items-center justify-center">
                    <MerchantPhoto src={formData.logo_url} alt={formData.name || "Shop"} kind="shop" />
                  </div>
                  <button type="button" disabled aria-label="Logo upload unavailable" className="mt-2 text-xs text-on-surface-variant">Upload unavailable</button>
                </div>
              </div>
            </div>
          </section>

          <button
            type="button"
            disabled
            className="w-full py-3 md:py-4 font-bold rounded-2xl bg-surface-container-highest text-on-surface-variant cursor-not-allowed"
          >
            Save Changes
          </button>
          <p className="text-xs text-on-surface-variant">Saving is unavailable. No changes will be sent.</p>
        </div>
      </form>
    </div>
  );
};
