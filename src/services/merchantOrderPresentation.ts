import {pickupCsvCell} from "./merchantHomePickup.ts";
// The persisted merchant inbox includes at most 250 recent records plus open
// orders. Never describe paginated historical rows as complete.
const date = new Intl.DateTimeFormat("en-CA", {timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit"});
export function merchantHistoryDate(value:string|Date): string {
  const d=new Date(value);
  if(!Number.isFinite(d.getTime()))return "Date unavailable";
  const parts=date.formatToParts(d);
  return ["year","month","day"].map(type=>parts.find(p=>p.type===type)?.value).join("-");
}
export function merchantPastDay(days:number,now=new Date()):string{
  const day=merchantHistoryDate(now);
  const d=new Date(day+"T12:00:00Z");
  d.setUTCDate(d.getUTCDate()-days);
  return merchantHistoryDate(d);
}
export function merchantDateMatches(value:string,start:string,end:string):boolean{
  if(!start&&!end)return true;
  const day=merchantHistoryDate(value);
  return day!=="Date unavailable"&&(!start||day>=start)&&(!end||day<=end);
}
export type MerchantReadState="unverified"|"fresh"|"failed";
export function confirmedPrintOrder<T extends {id:string;shop_id?:unknown}>(state:MerchantReadState,rows:T[],shopId:unknown,orderId:string):T|null {
  if(state!=="fresh"||shopId==null)return null;
  return rows.find(row=>row.id===orderId&&String(row.shop_id)===String(shopId))??null;
}
export function noticeSummaryState(orders:MerchantReadState,menu:MerchantReadState){
  const current=orders==="fresh"&&menu==="fresh";
  return {current,retry:!current};
}

// A backup is a snapshot of the loaded, verified shop inbox, not a complete
// accounting history. No cached/foreign or browser-simulation rows are exported.
export function verifiedOrderExportRows<T extends {id:string;shop_id?:unknown}>(state:MerchantReadState,rows:readonly T[],shopId:unknown):T[]|null {
  if(state!=="fresh"||shopId==null||String(shopId).trim()==="")return null;
  return rows.filter(row=>String(row.shop_id)===String(shopId)&&!row.id.startsWith("FAKE-"));
}

const orderExportTime=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
function exportTimestamp(value:unknown):string{
  if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return "";
  const parts=orderExportTime.formatToParts(new Date(value));
  const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(p=>p.type===type)?.value??"";
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}
export function merchantOrdersCsv(rows:readonly {id:string;product_name?:unknown;total_price?:unknown;status?:unknown;created_at?:unknown;customer_name?:unknown;address?:unknown;city?:unknown}[]):string{
  const headers=["Order ID","Product Name","Total Price","Status","Date (SAST)","Customer","Address"];
  const lines=rows.map(order=>[order.id,order.product_name,order.total_price,order.status,exportTimestamp(order.created_at),order.customer_name,
    [order.address,order.city].filter(value=>typeof value==="string"&&value.trim()).join(", ")]);
  return [headers,...lines].map(line=>line.map(pickupCsvCell).join(",")).join("\r\n");
}

type CompactSearchOrder={id:string;customer_name?:unknown;product_name?:unknown};
type CompactEntry={kind:"real"|"fake";order:CompactSearchOrder};
export function compactOrderMatchesSearch(order:CompactSearchOrder,search:string):boolean{
  const q=search.trim().toLowerCase();
  return !q||[order.id,order.customer_name,order.product_name].some(value=>String(value??"").toLowerCase().includes(q));
}
export function compactCompletedEntries<T extends CompactEntry>(entries:readonly T[],stage:string,viewMode:string,search:string):T[]{
  return viewMode==="active"&&stage==="all" ? entries.filter(entry=>compactOrderMatchesSearch(entry.order,search)):[];
}
export function compactVisibleRealOrders<T extends CompactEntry>(entries:readonly T[],completed:readonly T[]):Extract<T,{kind:"real"}>["order"][]{
  const seen=new Set<string>();
  return [...entries,...completed].filter((entry):entry is Extract<T,{kind:"real"}>=>{
    if(entry.kind!=="real"||seen.has(entry.order.id))return false;
    seen.add(entry.order.id);
    return true;
  }).map(entry=>entry.order);
}
