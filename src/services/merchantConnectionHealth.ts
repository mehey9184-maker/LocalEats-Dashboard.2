export type ConnectionHealth = "connected" | "shop-verified" | "degraded" | "connecting" | "offline";

/** This is a UI hint, never authority for an order or mutation. */
export function merchantConnectionHealth({
 online, shopVerified,shopVerifiedAt, orderReadNeeded, orderReadState,lastSuccessAt,now=Date.now(),
}:{
 online:boolean;shopVerified:boolean;shopVerifiedAt:number|null;orderReadNeeded:boolean;
 orderReadState:"unverified"|"fresh"|"failed";
 lastSuccessAt?:number|null;now?:number;
}):ConnectionHealth {
 if(!online)return "offline";
 const shopAge=shopVerifiedAt==null?Infinity:now-shopVerifiedAt;
 if(!shopVerified||shopAge<0||shopAge>60_000)return "connecting";
 if(orderReadState==="failed")return "degraded";
 if(!orderReadNeeded)return "shop-verified";
 const age=lastSuccessAt==null?Infinity:now-lastSuccessAt;
 return orderReadState==="fresh"&&age>=0&&age<=30_000?"connected":"connecting";
}
