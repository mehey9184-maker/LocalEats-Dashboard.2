export type ShopPoint={lat:number;lng:number};

// Numeric coordinates are necessary, not evidence of a physical storefront.
// Only a current precise browser measurement can suggest a confirmable pin.
export const SHOP_GPS_MAX_METRES=50;
export const SHOP_GPS_MAX_AGE_MS=120_000;

export function shopPoint(lat:unknown,lng:unknown):ShopPoint|null{
 if(typeof lat!=="number"||!Number.isFinite(lat)||Math.abs(lat)>90||
    typeof lng!=="number"||!Number.isFinite(lng)||Math.abs(lng)>180)return null;
 return {lat,lng};
}

export function inspectShopGps(position:GeolocationPosition,now=Date.now()):
 {kind:"precise";point:ShopPoint}|{kind:"approximate";point:ShopPoint}|{kind:"unavailable"}{
 const point=shopPoint(position.coords?.latitude,position.coords?.longitude);
 const {timestamp}=position, accuracy=position.coords?.accuracy;
 if(!point||!Number.isFinite(timestamp)||timestamp>now||now-timestamp>=SHOP_GPS_MAX_AGE_MS||
    !Number.isFinite(accuracy)||accuracy<=0)return {kind:"unavailable"};
 return {kind:accuracy<=SHOP_GPS_MAX_METRES?"precise":"approximate",point};
}
