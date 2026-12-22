type Identity={uid:string;isAnonymous?:boolean};
type Store=(args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{message:string}|null}>;
const fail=(status:number,code:string,error:string)=>({status,body:{success:false,code,error}});
export function createMenuWriter(store:Store){
 return async(user:Identity|undefined,body:unknown):Promise<{status:number;body:Record<string,unknown>}>=>{
  if(!user?.uid||user.isAnonymous)return fail(401,"UNAUTHORIZED","Sign in as a verified merchant.");
  if(!body||typeof body!=="object"||Array.isArray(body))return fail(400,"INVALID_MENU_CHANGE","Invalid menu change.");
  const b=body as Record<string,unknown>, keys=["shop_id","item_id","operation","changes","expected"];
  if(Object.keys(b).some(k=>!keys.includes(k))||typeof b.shop_id!=="string"||!b.shop_id.trim()||b.shop_id.length>180||typeof b.item_id!=="string"||!b.item_id.trim()||b.item_id.length>180||!["create","update"].includes(String(b.operation)))return fail(400,"INVALID_MENU_CHANGE","Invalid menu item or shop.");
  if(b.operation==="create"&&!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.item_id))return fail(400,"INVALID_MENU_CHANGE","Invalid new item reference.");
  const c=b.changes;
  if(!c||typeof c!=="object"||Array.isArray(c))return fail(400,"INVALID_MENU_CHANGE","Invalid menu fields.");
  const input=c as Record<string,unknown>;const allowed=["name","price","category","description","is_available"];
  if(!Object.keys(input).length||Object.keys(input).some(k=>!allowed.includes(k))||(b.operation==="create"&&allowed.some(k=>!(k in input))))return fail(400,"INVALID_MENU_CHANGE","Only supported menu fields can be saved.");
  const out:Record<string,unknown>={};
  for(const [k,v] of Object.entries(input)){
   if(k==="price"){if(typeof v!=="number"||!Number.isFinite(v)||v<0||v>99999.99||Math.abs(v*100-Math.round(v*100))>1e-7)return fail(400,"INVALID_PRICE","Enter a valid price with up to two decimals.");out[k]=Math.round(v*100)/100;}
   else if(k==="is_available"){if(typeof v!=="boolean")return fail(400,"INVALID_MENU_CHANGE","Invalid availability.");out[k]=v;}
   else {if(typeof v!=="string"||v.length>(k==="description"?1000:100)||(k!=="description"&&!v.trim()))return fail(400,"INVALID_MENU_CHANGE","Invalid menu text.");out[k]=v.trim();}
  }
  const expected=b.expected;
  if(b.operation==="update" && (!expected||typeof expected!=="object"||Array.isArray(expected)||Object.keys(expected).sort().join()!==Object.keys(out).sort().join()))return fail(400,"MENU_EXPECTED_REQUIRED","Refresh the menu before editing.");
  if(b.operation==="create"&&expected!==undefined&&expected!==null)return fail(400,"INVALID_MENU_CHANGE","Unexpected existing item.");
  try{
   const {data,error}=await store({p_uid:user.uid,p_shop_id:b.shop_id,p_item_id:b.item_id,p_operation:b.operation,p_changes:out,p_expected:expected??null});
   if(error){if(error.message==="MENU_FORBIDDEN")return fail(403,"MENU_FORBIDDEN","You do not own this approved shop.");if(error.message==="MENU_CONFLICT")return fail(409,"MENU_CONFLICT","Item changed or reference already exists. Refresh before retrying.");if(error.message==="MENU_INVALID")return fail(400,"INVALID_MENU_CHANGE","Invalid menu fields.");return fail(503,"MENU_SAVE_UNCONFIRMED","Menu save was not confirmed. Refresh before retrying.");}
   if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Unconfirmed");
   const row=data as Record<string,unknown>;
   if(row.id!==b.item_id||row.shop_id!==b.shop_id||Object.entries(out).some(([k,v])=>row[k]!==v))throw Error("Unconfirmed");
   return {status:200,body:{success:true,item:row}};
  }catch{return fail(503,"MENU_SAVE_UNCONFIRMED","Menu save was not confirmed. Refresh before retrying.");}
 };
}
