import {OrderContractError} from "./orderContract.js";
import {UUID,object} from "./pickupService.js";
export type RecoveryState={phase:"clear"|"reserved"|"committed";revision:number;key:string|null;order_id:string|null};
const unavailable=()=>new OrderContractError(503,"PICKUP_RECOVERY_UNAVAILABLE","Order recovery is unavailable. No new order is confirmed.");
export function parseRecoveryState(raw:unknown):RecoveryState{
 const row=object(raw);
 const {phase,revision,key,order_id}=row;
 if(!["clear","reserved","committed"].includes(String(phase))||!Number.isInteger(revision)||Number(revision)<0||Number(revision)>2147483647)
  throw unavailable();
 if(phase==="clear"?(key!==null||order_id!==null):
   (typeof key!=="string"||!UUID.test(key)||(phase==="reserved"?order_id!==null:typeof order_id!=="string"||!UUID.test(order_id))))throw unavailable();
 return {phase,revision,key,order_id} as RecoveryState;
}
export const recoveryUnavailable=unavailable;
