import {Router,type RequestHandler,type Response} from "express";
import type {AuthenticatedRequest} from "../middleware/authenticateFirebase.js";
import {UUID,object,onlyKeys} from "../orders/pickupService.js";
import {OrderContractError} from "../orders/orderContract.js";
export const pickupMealReviewsEnabled=()=>process.env.PICKUP_MEAL_REVIEWS_ENABLED==="true";
type Rpc=(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{message?:string}|null}>;
const errors:Record<string,[number,string]>={
 INVALID_REVIEW:[400,"Choose 1 to 5 stars; comments must be 300 characters or fewer."],
 REVIEW_NOT_ELIGIBLE:[404,"A review is not available for that pickup."],
 REVIEW_NOT_DUE:[409,"The review is not ready yet."],
 REVIEW_FINAL:[409,"This pickup's feedback choice is already final."],
};
const fail=(code:string):never=>{const [status,message]=errors[code]??[503,"Review service unavailable. Nothing was confirmed."];throw new OrderContractError(status,errors[code]?code:"REVIEW_SERVICE_UNAVAILABLE",message);};
const validDate=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function makePickupMealReviewsRouter({rpc,authenticate,enabled=pickupMealReviewsEnabled}:{rpc:Rpc;authenticate:RequestHandler;enabled?:()=>boolean}){
 const router=Router();router.use(authenticate);
 const error=(res:Response,e:unknown)=>{const err=e instanceof OrderContractError?e:new OrderContractError(503,"REVIEW_SERVICE_UNAVAILABLE","Review service unavailable. Nothing was confirmed.");res.status(err.status).set("Cache-Control","no-store").json({success:false,code:err.code,error:err.message});};
 const uid=(req:AuthenticatedRequest)=>{
  if(!req.authUser?.uid||req.authUser.isAnonymous)throw new OrderContractError(401,"UNAUTHORIZED","Sign in to review your pickup.");
  if(!enabled())throw new OrderContractError(503,"REVIEWS_DISABLED","Meal reviews are not enabled.");
  return req.authUser.uid;
 };
 router.get("/prompt",async(req:AuthenticatedRequest,res)=>{
  try{
   const customer=uid(req);const result=await rpc("pickup_meal_review_prompt",{p_uid:customer});
   if(result.error)fail(result.error.message??"");
   if(result.data===null){res.set("Cache-Control","no-store").json({success:true,prompt:null});return;}
   const row=object(result.data);
   if(typeof row.order_id!=="string"||!UUID.test(row.order_id)||typeof row.restaurant_name!=="string"||!row.restaurant_name.trim()||!validDate(row.collected_at)||!validDate(row.available_at)||Date.parse(row.available_at)<Date.parse(row.collected_at)+20*60000)fail("");
   res.set("Cache-Control","no-store").json({success:true,prompt:{order_id:row.order_id,restaurant_name:row.restaurant_name,collected_at:row.collected_at,available_at:row.available_at}});
  }catch(e){error(res,e);}
 });
 router.post("/:orderId",async(req:AuthenticatedRequest,res)=>{
  try{
   const customer=uid(req),id=String(req.params.orderId);
   if(!UUID.test(id))fail("INVALID_REVIEW");
   const body=object(req.body);
   if(typeof body.action!=="string"||!["later","skip","submit"].includes(body.action))fail("INVALID_REVIEW");
   const submitting=body.action==="submit";
   onlyKeys(body,submitting?["action","rating","comment"]:["action"]);
   if(submitting&&(!Number.isInteger(body.rating)||Number(body.rating)<1||Number(body.rating)>5||(body.comment!==undefined&&(typeof body.comment!=="string"||body.comment.length>300))))fail("INVALID_REVIEW");
   const r=await rpc("pickup_meal_review_action",{p_uid:customer,p_order_id:id,p_action:body.action,p_rating:submitting?body.rating:null,p_comment:submitting?body.comment??null:null});
   if(r.error)fail(r.error.message??"");
   const state=object(r.data),expected=body.action==="skip"?"skipped":body.action==="submit"?"submitted":"later";
   if(state.status!==expected||(expected==="later"?!validDate(state.available_at):state.available_at!==null))fail("");
   res.set("Cache-Control","no-store").json({success:true,status:state.status,available_at:state.available_at});
  }catch(e){error(res,e);}
 });
 return router;
}
