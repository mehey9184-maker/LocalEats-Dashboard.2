import {merchantHistoryDate} from "./merchantOrderPresentation.ts";

// View-only label from the verified shop already supplied to the merchant page.
// This deliberately does not confer any test/write permission.
type ShopIdentity={id:unknown;name?:unknown};
export function isNamedTestShop(shop:ShopIdentity|null|undefined,order?:{shop_id?:unknown}):boolean{
 return String(shop?.id)==="shop-my-kota-ivory-park"&&shop?.name==="My-Kota · TEST SHOP"&&
  (order===undefined||String(order.shop_id)===String(shop.id));
}

export function ticketItemSummary(order:{delivery_type?:unknown;product_name?:unknown;items?:unknown}):string {
 if(order.delivery_type!=="collection")return typeof order.product_name==="string"&&order.product_name.trim()?order.product_name:"Open full order for items";
 if(!Array.isArray(order.items)||!order.items.length||order.items.length>50)return "Item details unavailable";
 const lines:string[]=[];
 for(const item of order.items){
  if(!item||typeof item!=="object"||typeof item.name!=="string"||!item.name.trim()||
     typeof item.quantity!=="number"||!Number.isSafeInteger(item.quantity)||item.quantity<1)return "Item details unavailable";
  lines.push(`${item.quantity} × ${item.name}`);
 }
 return lines.join(" · ");
}

export function ticketDayLabel(value:string|undefined,now:number):"Today"|"Earlier"|null{
 if(!value||!Number.isFinite(Date.parse(value))||!Number.isFinite(now)||Date.parse(value)>now+60_000)return null;
 return merchantHistoryDate(value)===merchantHistoryDate(new Date(now))?"Today":"Earlier";
}

// "Fulfilled today" describes a completed collection, not when the order came in.
export function terminalOnMerchantDay(order:{status:string;delivery_type?:string|null;pickup_status?:string;completed_at?:string;updated_at?:string;payment_status?:unknown;revision?:unknown},now:number):boolean{
 if(order.status!=="completed")return false;
 if(order.delivery_type==="collection"){
  // The authoritative pickup state machine increments revision on each transition,
  // writes updated_at at collection, and forbids any further terminal mutation.
  if(order.pickup_status!=="collected"||order.payment_status!=="paid"||order.revision!==4)return false;
  return ticketDayLabel(order.completed_at||order.updated_at,now)==="Today";
 }
 // Legacy deliveries do not share that immutable terminal contract.
 return ticketDayLabel(order.completed_at,now)==="Today";
}
