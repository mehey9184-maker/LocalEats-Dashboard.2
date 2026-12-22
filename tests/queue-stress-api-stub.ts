// Test-only adapter: never contacts a network or runs a real order action.
export const MerchantApi={getPendingPickupCommandPath:()=>null,transitionPickupOrder:async(order:{id:string},action:string)=>{if(action!=='accept'||!order.id.endsWith('-synthetic'))throw Error('Fixture only accepts synthetic orders');window.dispatchEvent(new CustomEvent('fixture-accept',{detail:{id:order.id}}));return {};}};
export class MerchantApiError extends Error {}
