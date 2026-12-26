import {Router,type RequestHandler,type Response} from "express";
import type {AuthenticatedRequest} from "../middleware/authenticateFirebase.js";
import {assertControlledPickup} from "../middleware/controlledPickup.js";
import {assertPickupWritesDisabled} from "../middleware/pickupWriteGate.js";
import {UUID,object,onlyKeys,parsePickupInput,creationHash} from "../orders/pickupService.js";
import {OrderContractError} from "../orders/orderContract.js";
import {parseRecoveryState,recoveryUnavailable} from "../orders/pickupCreateRecovery.js";
type Rpc=(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{message?:string}|null}>;
const invalid=()=>new OrderContractError(400,"INVALID_REQUEST","Invalid order recovery request.");
const conflict=()=>new OrderContractError(409,"PICKUP_RECOVERY_CONFLICT","Previous order status changed. Check it again.");
const revision=(value:unknown)=>{if(!Number.isInteger(value)||Number(value)<0||Number(value)>2147483647)throw invalid();return Number(value);};
export function makePickupCreateRecoveryRouter({rpc,authenticate}:{rpc:Rpc;authenticate:RequestHandler}){
 const router=Router();router.use(authenticate);
 const uid=(req:AuthenticatedRequest)=>{if(!req.authUser?.uid||req.authUser.isAnonymous)throw new OrderContractError(401,"UNAUTHORIZED","Sign in to check your pickup.");return req.authUser.uid;};
 const respond=async(res:Response,name:string,args:Record<string,unknown>)=>{
  const result=await rpc(name,args);
  if(result.error){if(result.error.message==="PICKUP_RECOVERY_CONFLICT")throw conflict();throw recoveryUnavailable();}
  res.set("Cache-Control","no-store").json({success:true,recovery:parseRecoveryState(result.data)});
 };
 const failure=(res:Response,e:unknown)=>{const err=e instanceof OrderContractError?e:recoveryUnavailable();res.set("Cache-Control","no-store").status(err.status).json({success:false,code:err.code,error:err.message});};
 router.get("/",async(req:AuthenticatedRequest,res)=>{try{
  if(Object.keys(req.query).length)throw invalid();
  await respond(res,"pickup_create_recovery_read",{p_uid:uid(req)});
 }catch(e){failure(res,e);}});
 router.post("/reserve",async(req:AuthenticatedRequest,res)=>{try{
  const customer=uid(req);assertPickupWritesDisabled({delivery_type:"collection"});
  const body=object(req.body);onlyKeys(body,["revision","request"]);
  const request=parsePickupInput(body.request,true);
  assertControlledPickup({user_id:customer,shop_id:request.input.shop_id});
  await respond(res,"pickup_create_recovery_reserve",{p_uid:customer,p_revision:revision(body.revision),p_key:request.input.idempotency_key,p_hash:creationHash(customer,request)});
 }catch(e){failure(res,e);}});
 router.post("/resolve",async(req:AuthenticatedRequest,res)=>{try{
  const customer=uid(req);assertPickupWritesDisabled({delivery_type:"collection"});
  const body=object(req.body);onlyKeys(body,["revision","key","action","order_id"]);
  if(typeof body.key!=="string"||!UUID.test(body.key)||!(body.action==="discard"||body.action==="acknowledge"))throw invalid();
  if(body.action==="discard"?body.order_id!==null:typeof body.order_id!=="string"||!UUID.test(body.order_id))throw invalid();
  await respond(res,"pickup_create_recovery_resolve",{p_uid:customer,p_revision:revision(body.revision),p_key:body.key,p_action:body.action,p_order_id:body.order_id});
 }catch(e){failure(res,e);}});
 return router;
}
