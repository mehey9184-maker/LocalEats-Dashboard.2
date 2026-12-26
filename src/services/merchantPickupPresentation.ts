import {merchantOrderReference} from "./merchantPickupPolicy.ts";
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

type PickupPaymentDisplay={id:string;delivery_type?:unknown;pickup_status?:unknown;status?:unknown;payment_status?:unknown;payment_method?:unknown;total_price?:unknown};
const methodName=(method:unknown):string|null=>method==="cash"?"Cash":method==="card_machine"?"Card machine":null;

// The server stores the requested method until payment, then replaces it with the method actually received.
export function pickupPaymentMethodLabel(order:PickupPaymentDisplay):string|null {
 if(order.delivery_type!=="collection")return null;
 const method=methodName(order.payment_method);
 if(order.payment_status==="unpaid")return method?`Customer chose: ${method}`:"Customer payment choice unavailable";
 if(order.payment_status==="paid")return method?`Paid by: ${method}`:"Recorded payment method unavailable";
 return null;
}

export function pickupPaymentConfirmationPrompt(order:PickupPaymentDisplay,actualMethod:"cash"|"card_machine",testShop:boolean,simulated=false):string|null {
 const method=methodName(actualMethod);
 if(order.delivery_type!=="collection"||order.payment_status!=="unpaid"||
   (order.pickup_status??order.status)!=="ready_for_pickup"||!method||
   typeof order.total_price!=="number"||!Number.isFinite(order.total_price)||order.total_price<0)return null;
 const original=methodName(order.payment_method);
 const mismatch=original&&original!==method?`\nCustomer chose ${original}; you selected ${method}. Confirm the actual method received.`:"";
 const instruction=simulated?"TEST ONLY: Simulate payment; no real money will be recorded.":
   testShop?"TEST SHOP: Record simulated payment only. No actual money should change hands.":
   "Confirm you have actually received payment at the shop?";
 return `${instruction}\nOrder #${merchantOrderReference(order)} · R ${order.total_price.toFixed(2)} · ${method}${mismatch}`;
}

const collectionTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Johannesburg",hourCycle:"h23",day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
export function pickupCollectionLabel(order:{status?:unknown;delivery_type?:unknown;pickup_status?:unknown;completed_at?:string;updated_at?:string;created_at?:string;payment_status?:unknown;revision?:unknown},now=Date.now()):string|null {
 // Same immutable terminal contract as terminalOnMerchantDay. Other timestamps may describe a different action.
 if(order.delivery_type!=="collection"||order.status!=="completed"||order.pickup_status!=="collected"||
   order.payment_status!=="paid"||order.revision!==4)return null;
 const value=order.completed_at||order.updated_at;
 if(!value||!ticketDayLabel(value,now)||(order.created_at&&Number.isFinite(Date.parse(order.created_at))&&Date.parse(value)<Date.parse(order.created_at)))return null;
 return `Collected: ${collectionTime.format(new Date(value)).replace(" at ",", ")} SAST`;
}
