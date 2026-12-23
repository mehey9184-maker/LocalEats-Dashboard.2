// Public presentation data only. Do not send customer information or tracking URLs.
// Reuse the same bounded optimized Cloudinary variant as the shop UI; no new API call.
const MEDIA=/^https:\/\/res\.cloudinary\.com\/qar6mljr\/image\/upload\/(?:w_400,q_auto,f_auto\/)?(v[0-9]{1,14}\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif))$/i;
export type ShopPushContext={shop_name?:unknown;shop_cover_url?:unknown};
export function publicShopPushContext(context:ShopPushContext):Record<string,string>{
  const result:Record<string,string>={};
  if(typeof context.shop_name==="string"&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(context.shop_name)){
    const name=context.shop_name.trim();
    if(name&&[...name].length<=48)result.shop_name=name;
  }
  if(typeof context.shop_cover_url==="string"&&context.shop_cover_url.length<=300){
    const match=MEDIA.exec(context.shop_cover_url);
    if(match)result.shop_cover_url="https://res.cloudinary.com/qar6mljr/image/upload/w_400,q_auto,f_auto/"+match[1];
  }
  return result;
}
