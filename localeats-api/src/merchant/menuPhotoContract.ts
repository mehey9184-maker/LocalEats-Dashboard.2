import {randomUUID} from 'node:crypto';
import jpeg from 'jpeg-js';
export const MENU_PHOTO_MAX_BYTES=64*1024;
export const MENU_PHOTO_MAX_EDGE=640;
export const MENU_PHOTO_BUCKET='menu-photos';
type Identity={uid:string;isAnonymous?:boolean};
type Store={
 lookup:(uid:string,shop:string,item:string)=>Promise<{current:string|null}|null>;
 countVersions:(shop:string,item:string)=>Promise<number>;
 upload:(path:string,data:Buffer)=>Promise<string>;
 commit:(uid:string,shop:string,item:string,expected:string|null,url:string|null)=>Promise<Record<string,unknown>>;
 remove:(path:string)=>Promise<void>;
};
const fail=(status:number,code:string,error:string)=>({status,body:{success:false,code,error}});
const safeId=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(x);
const knownPath=(url:string|null,shop:string,item:string)=>{
 if(!url)return null;
 try{const parsed=new URL(url);const prefix='/storage/v1/object/public/'+MENU_PHOTO_BUCKET+'/'+shop+'/'+item+'/';
  const name=parsed.pathname.slice(prefix.length);
  return parsed.protocol==='https:'&&parsed.hostname.endsWith('.supabase.co')&&parsed.pathname.startsWith(prefix)&&/^[0-9a-f-]{36}\.jpg$/.test(name)&&!parsed.search&&!parsed.hash?shop+'/'+item+'/'+name:null;
 }catch{return null}
};
// Bounded JPEG marker parsing; client strips metadata by re-encoding. Reject
// metadata-bearing APP1 and APP3–APP15 and comments; admit only bounded ICC APP2, non-JPEG, malformed dimensions,
// oversized payload, SVG and arbitrary URLs before storage is contacted.
export function parseMenuPhoto(input:unknown):Buffer|null{
 if(typeof input!=='string'||!input.length||input.length>4*Math.ceil(MENU_PHOTO_MAX_BYTES/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(input))return null;
 const data=Buffer.from(input,'base64');
 if(data.toString('base64')!==input||data.length>MENU_PHOTO_MAX_BYTES||data.length<20||data[0]!==255||data[1]!==216||data.at(-2)!==255||data.at(-1)!==217)return null;
 let offset=2,frame=false;
 while(offset+4<data.length){
  if(data[offset++]!==255)return null;
  while(data[offset]===255)offset++;
  const marker=data[offset++];
  if(marker===0xfe||(marker>=0xe1&&marker<=0xef&&marker!==0xe2))return null;
  if(marker===0xda)return frame?data:null;
  if(marker===0xd8||marker===0xd9||marker===0x00||(marker>=0xd0&&marker<=0xd7))return null;
  const length=data.readUInt16BE(offset); if(length<2||offset+length>data.length-2)return null;
  if(marker===0xe2&&(length<16||data.subarray(offset+2,offset+14).toString("latin1")!=="ICC_PROFILE\0"))return null;
  if(marker===0xc0||marker===0xc2){
   if(frame||length<11||data[offset+2]!==8)return null;
   const h=data.readUInt16BE(offset+3),w=data.readUInt16BE(offset+5);
   if(w<1||h<1||w>MENU_PHOTO_MAX_EDGE||h>MENU_PHOTO_MAX_EDGE)return null;
   frame=true;
  }
  offset+=length;
 }
 return null;
}
function sanitizePhoto(data:Buffer):Buffer|null{
 try{
  const raster=jpeg.decode(data,{useTArray:true,tolerantDecoding:false,maxResolutionInMP:1,maxMemoryUsageInMB:16});
  if(raster.width>MENU_PHOTO_MAX_EDGE||raster.height>MENU_PHOTO_MAX_EDGE)return null;
  for(const quality of [80,65,50]){
   const clean=jpeg.encode({data:raster.data,width:raster.width,height:raster.height},quality).data;
   if(clean.length<=MENU_PHOTO_MAX_BYTES)return Buffer.from(clean);
  }
  return null;
 }catch{return null}
}
export function createMenuPhotoWriter(store:Store){
 return async(user:Identity|undefined,raw:unknown):Promise<{status:number;body:Record<string,unknown>}>=>{
  if(!user?.uid||user.isAnonymous)return fail(401,'UNAUTHORIZED','Sign in as a verified merchant.');
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail(400,'MENU_PHOTO_INVALID','Invalid photo request.');
  const b=raw as Record<string,unknown>;
  if(Object.keys(b).some(k=>!['shop_id','item_id','expected_image_url','photo_base64'].includes(k))||!safeId(b.shop_id)||!safeId(b.item_id)||
      !(b.expected_image_url===null||(typeof b.expected_image_url==='string'&&b.expected_image_url.length<=2048)))return fail(400,'MENU_PHOTO_INVALID','Invalid photo request.');
  const shop=b.shop_id,item=b.item_id,expected=b.expected_image_url;
  const data=b.photo_base64===null?null:parseMenuPhoto(b.photo_base64);
  if(data===null&&b.photo_base64!==null)return fail(400,'MENU_PHOTO_INVALID','Photo must be a compressed JPEG of at most 64 KB.');
  let path:string|null=null;
  try{
   const current=await store.lookup(user.uid,shop,item);
   if(!current)return fail(403,'MENU_FORBIDDEN','You do not own this approved shop.');
   if(current.current!==expected)return fail(409,'MENU_CONFLICT','Photo changed. Refresh before retrying.');
   let url:string|null=null;
   if(data){
    const clean=sanitizePhoto(data);
    if(!clean)return fail(400,"MENU_PHOTO_INVALID","Photo could not be decoded safely.");
    // A few retained versions allow uncertain results without unbounded storage abuse.
    if(await store.countVersions(shop,item)>=6)return fail(409,'MENU_PHOTO_LIMIT','Photo storage needs review before replacing this item again.');
    path=shop+'/'+item+'/'+randomUUID()+'.jpg';url=await store.upload(path,clean);
    if(knownPath(url,shop,item)!==path)throw Error('UNCONFIRMED_STORAGE');
   }
   const row=await store.commit(user.uid,shop,item,expected,url);
   if(row.id!==item||row.shop_id!==shop||row.image_url!==url)throw Error('UNCONFIRMED_PHOTO');
   const prior=knownPath(expected,shop,item);
   if(prior&&prior!==path)await store.remove(prior).catch(()=>{/* An orphan is bounded by the per-item cap. */});
   return {status:200,body:{success:true,item:row}};
  }catch(error){
   if(error instanceof Error&&['MENU_CONFLICT','MENU_FORBIDDEN'].includes(error.message)){
    if(path)await store.remove(path).catch(()=>{});
    return fail(error.message==='MENU_FORBIDDEN'?403:409,error.message,'Photo was not changed. Refresh before retrying.');
   }
   // An ambiguous database commit may have succeeded; never delete its object.
   return fail(503,'MENU_PHOTO_UNCONFIRMED','Photo save was not confirmed. Refresh before retrying.');
  }
 };
}
