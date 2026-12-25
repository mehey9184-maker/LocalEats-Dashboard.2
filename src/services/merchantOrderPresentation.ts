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
