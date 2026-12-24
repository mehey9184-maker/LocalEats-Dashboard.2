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
