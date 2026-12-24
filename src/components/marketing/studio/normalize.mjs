export function normalizeMenu(shopId,menu){
 if(shopId==null||!String(shopId).trim())return [];
 return (Array.isArray(menu)?menu:[]).filter(r=>r&&String(r.shop_id)===String(shopId)&&r.is_available===true&&typeof r.name==='string'&&r.name.trim()&&r.price!==null&&r.price!==''&&Number.isFinite(Number(r.price))&&Number(r.price)>=0&&r.id!=null).map(r=>({id:String(r.id),name:r.name.trim(),price:Number(r.price),category:String(r.category||'Menu'),description:String(r.description||''),imageUrl:typeof r.image_url==='string'&&(/^(?:https:\/\/|\/(?!\/))/.test(r.image_url))?r.image_url:''}));
}

// Temporary artwork images are a separate, memory-only overlay on normalized rows.
export const isSessionPhoto = value => typeof value==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value) && value.length<=2_000_000;
export function withSessionPhotos(rows,photos){
 return rows.map(row=>{const value=photos.get(row.id);return isSessionPhoto(value)?{...row,imageUrl:value,sessionPhoto:true}:row});
}
export function checkPhotoFile(file){
 if(!file||!['','application/octet-stream','image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP photo.');
 if(!Number.isFinite(file.size)||file.size<=0||file.size>12*1024*1024)throw Error('Choose a photo smaller than 12 MB.');
 return true;
}
export function detectPhotoType(bytes){
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
 if([82,73,70,70].every((v,i)=>bytes[i]===v)&&[87,69,66,80].every((v,i)=>bytes[i+8]===v))return 'image/webp';
 throw Error('Choose a valid JPG, PNG or WebP photo.');
}
export function photoDimensions(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>40_000_000)throw Error('This photo is too large. Choose a smaller photo.');
 const ratio=Math.min(1,1280/Math.max(width,height));return {width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))};
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const luminance=(r,g,b)=>.2126*r+.7152*g+.0722*b;
// Bounded automatic exposure and edge-only detail enhancement. Never synthesize pixels or food.
export function enhancePixels(src,width,height){
 if(src.length!==width*height*4)throw Error('Invalid photo pixels.');
 const hist=new Uint32Array(256),pixels=width*height;
 for(let i=0;i<src.length;i+=4)hist[Math.round(luminance(src[i],src[i+1],src[i+2]))]++;
 const quantile=q=>{let count=0;for(let i=0;i<256;i++){count+=hist[i];if(count>=pixels*q)return i}return 255};
 const median=quantile(.5),hi=quantile(.97);
 // Lift shadows, compress overly bright scenes slightly; neutral scenes are nearly unchanged.
 const gamma=clamp(Math.log(.5)/Math.log(clamp(median/255,.01,.99)),.82,1.12);
 const g=median<112?Math.min(1,gamma):median>185&&hi>235?Math.max(1,gamma):1;
 const table=Array.from({length:256},(_,v)=>255*Math.pow(v/255,g));
 const out=new Uint8ClampedArray(src.length);
 for(let i=0;i<src.length;i+=4){
  const lum=luminance(src[i],src[i+1],src[i+2]),lift=table[Math.round(lum)]-lum;
  const desired=clamp(lift,-18,26)*(hi>247&&lum>185?.35:1);
  // Apply equal RGB movement inside channel headroom; avoid new clipping or hue shift.
  const peak=Math.max(src[i],src[i+1],src[i+2]),floor=Math.min(src[i],src[i+1],src[i+2]);
  const delta=clamp(desired,-Math.max(0,floor-2),Math.max(0,253-peak));
  for(let c=0;c<3;c++)out[i+c]=src[i+c]+delta;
  out[i+3]=src[i+3];
 }
 // Mild unsharp edge boost only on meaningful detail, not on flat areas/noise.
 const base=new Uint8ClampedArray(out);
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const i=(y*width+x)*4,l=luminance(base[i],base[i+1],base[i+2]);
  let avg=0;for(const j of [i-4,i+4,i-width*4,i+width*4])avg+=luminance(base[j],base[j+1],base[j+2])/4;
  const edge=l-avg;if(Math.abs(edge)<14||Math.abs(edge)>85)continue;
  const peak=Math.max(base[i],base[i+1],base[i+2]),floor=Math.min(base[i],base[i+1],base[i+2]);const boost=clamp(clamp(edge*.10,-5,5),-Math.max(0,floor-2),Math.max(0,253-peak));for(let c=0;c<3;c++)out[i+c]=base[i+c]+boost;
 }
 return out;
}
export async function cleanSessionPhoto(file){
 checkPhotoFile(file);
 const type=detectPhotoType(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 const picture=file.type===type?file:new Blob([file],{type});
 let source,release=()=>{};
 try{
  if(typeof createImageBitmap==='function'){source=await createImageBitmap(picture,{imageOrientation:'from-image'});release=()=>source.close();}
  else{const object=URL.createObjectURL(picture);release=()=>URL.revokeObjectURL(object);source=new Image();source.src=object;await source.decode();}
  const {width,height}=photoDimensions(source.width,source.height),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Photo editing is unavailable on this device.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,width,height);
  const original=canvas.toDataURL('image/jpeg',.86), image=ctx.getImageData(0,0,width,height);
  image.data.set(enhancePixels(image.data,width,height));ctx.putImageData(image,0,0);
  let result=canvas.toDataURL('image/jpeg',.86);if(!isSessionPhoto(result))result=canvas.toDataURL('image/jpeg',.68);
  if(!isSessionPhoto(result))throw Error('Photo is too complex. Choose a smaller photo.');
  return {result,original};
 }catch(error){throw Error(error?.message||'This photo could not be opened. Choose another photo.');}finally{release();}
}
