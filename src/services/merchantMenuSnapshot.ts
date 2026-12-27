/** Canonical account/shop scope shared by the authenticated producer and UI. */
export function merchantMenuScope(uid:string|null|undefined,shopId:string|number|null|undefined):string|null {
 return uid && shopId != null && String(shopId) !== "" ? JSON.stringify([uid,String(shopId)]) : null;
}
export interface MerchantMenuSnapshot<T> {
 scope:string|null;
 state:"loading"|"ready"|"failed";
 items:T[];
}
export function selectMerchantMenuSnapshot<T>(scope:string|null,snapshot:MerchantMenuSnapshot<T>):MerchantMenuSnapshot<T>{
 if(!scope||scope!==snapshot.scope)return {scope,state:"loading",items:[]};
 if(snapshot.state!=="ready")return {...snapshot,items:[]};
 return snapshot;
}
