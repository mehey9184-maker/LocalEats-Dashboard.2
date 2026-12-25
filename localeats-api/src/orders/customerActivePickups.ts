import {OrderContractError} from './orderContract.js';

// One bounded server-owned read, with a count from the same response. The
// filter is a literal and never incorporates caller-supplied status or identity.
export const CUSTOMER_ACTIVE_PICKUP_LIMIT=100;
export const CUSTOMER_ACTIVE_PICKUP_FILTER='status.is.null,status.not.in.(collected,cancelled,completed,rejected,declined,delivered)';
export const CUSTOMER_ACTIVE_PICKUP_FIELDS='id,shop_id,user_id,delivery_type,status,payment_status,revision,total_price,items,created_at';
const activeStates=new Set(['pending','preparing','ready_for_pickup']);
const incomplete=()=>new OrderContractError(503,'ACTIVE_PICKUPS_INCOMPLETE','All active pickups could not be verified. Please retry.');
export function customerActivePickupResponse(uid:string,rows:unknown,count:unknown){
 if(!uid||!Array.isArray(rows)||typeof count!=='number'||!Number.isSafeInteger(count)||count<0||
   count>CUSTOMER_ACTIVE_PICKUP_LIMIT||rows.length!==count)throw incomplete();
 const ids=new Set<string>();
 const orders=rows.map(row=>{
  if(!row||typeof row!=='object'||typeof row.id!=='string'||!row.id||ids.has(row.id)||row.user_id!==uid||
   row.delivery_type!=='collection'||typeof row.shop_id!=='string'||!row.shop_id||!activeStates.has(row.status)||
   typeof row.payment_status!=='string'||!Number.isSafeInteger(row.revision)||row.revision<0||
   typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at))||
   typeof row.total_price!=='number'||!Number.isFinite(row.total_price)||row.total_price<0||!Array.isArray(row.items))throw incomplete();
  const items=row.items.map((item:unknown)=>{
   if(!item||typeof item!=='object')throw incomplete();
   const line=item as {name?:unknown;quantity?:unknown};
   if(typeof line.name!=='string'||!line.name.trim()||typeof line.quantity!=='number'||!Number.isSafeInteger(line.quantity)||line.quantity<1)throw incomplete();
   return {name:line.name,quantity:line.quantity};
  });
  ids.add(row.id);
  return {id:row.id,shop_id:row.shop_id,user_id:uid,delivery_type:'collection' as const,status:row.status,
   payment_status:row.payment_status,revision:row.revision,total_price:row.total_price,items,created_at:row.created_at};
 });
 return {success:true,complete:true,active_count:count,orders};
}
