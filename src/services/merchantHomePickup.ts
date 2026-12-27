// Home is scoped to the API-verified shop and persisted pickup fulfillment.
// Historical delivery records remain accessible through order history.
export function pickupHomeOrders<T extends {shop_id?:unknown;delivery_type?:string}>(orders:T[],shopId:unknown):T[]{
 if(shopId==null || String(shopId)==='')return [];
 return orders.filter(order=>order.delivery_type==='collection' && String(order.shop_id)===String(shopId));
}
export function pickupReadyCount(orders:{status?:string;pickup_status?:string}[]):number {
 return orders.filter(order=>['ready','ready_for_pickup'].includes(order.pickup_status ?? order.status ?? '')).length;
}
const businessDate=new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',year:'numeric',month:'2-digit',day:'2-digit'});
export function pickupDayKey(value:string|number|Date):string|null {
 const date=new Date(value instanceof Date ? value.getTime() : value);
 if(!Number.isFinite(date.getTime()))return null;
 const parts=businessDate.formatToParts(date),part=(type:string)=>parts.find(item=>item.type===type)?.value;
 return `${part('year')}-${part('month')}-${part('day')}`;
}
/** Monday start in South Africa, independent of the browser timezone. */
export function pickupWeekStartKey(now:string|number|Date):string|null{
 const today=pickupDayKey(now);if(!today)return null;
 const date=new Date(today+"T00:00:00Z");
 date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 return date.toISOString().slice(0,10);
}
export function pickupWeekInbox<T extends {created_at:string}>(orders:T[],now=Date.now()):T[]{
 const start=pickupWeekStartKey(now),today=pickupDayKey(now);
 if(!start||!today)return [];
 return orders.filter(row=>{const day=pickupDayKey(row.created_at);return day!==null&&day>=start&&day<=today&&new Date(row.created_at).getTime()<=now;});
}
export function confirmedShopRefresh<T extends {id?:unknown;owner_id?:unknown;approval_status?:unknown}>(shop:T|null|void,ownerId:unknown,shopId:unknown):shop is T{
 return !!shop&&ownerId!=null&&shopId!=null&&String(shop.owner_id)===String(ownerId)&&String(shop.id)===String(shopId)&&shop.approval_status==="approved";
}
export function confirmedAvailabilityMessage(available:boolean,orderingEnabled:boolean):string{
 return available?orderingEnabled?"Shop availability confirmed. Pickup eligibility is checked by the service.":"Shop availability confirmed. Pickup ordering remains disabled.":"Shop is unavailable. New pickup orders are paused.";
}
export function pickupCsvCell(value:unknown):string {
 const text=String(value ?? '');
 // Spreadsheet readers may ignore leading spaces and ASCII control characters.
 let first=0;
 while(first<text.length&&(text.charCodeAt(first)<=32||/\s/.test(text[first])))first++;
 const safe=first<text.length&&"=+-@".includes(text[first]) ? "'"+text : text;
 return '"'+safe.replaceAll('"','""')+'"';
}
export function pickupReportCsv(orders:{id:unknown;product_name?:unknown;total_price?:unknown;status?:unknown;pickup_status?:unknown;payment_status?:unknown;created_at?:unknown}[],scope?:string):string {
 const rows:unknown[][]=[['Order ID','Product','Order total','Pickup status','Payment status','Created at'],
  ...orders.map(order=>[order.id,order.product_name,order.total_price,order.pickup_status ?? order.status,order.payment_status,order.created_at])];
 return rows.map((row,index)=>(scope?[...row,index===0?'Report scope':scope]:row).map(pickupCsvCell).join(',')).join('\r\n');
}
