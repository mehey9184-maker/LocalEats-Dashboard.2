export const PHOTO_MAX_BYTES=64*1024;
type Compress=(file:File)=>Promise<Blob>;
const defaultCompress:Compress=async(file)=>{
 const {default:compress}=await import('browser-image-compression');
 return compress(file,{maxSizeMB:0.06,maxWidthOrHeight:640,useWebWorker:true,fileType:'image/jpeg',preserveExif:false,maxIteration:12,initialQuality:0.82});
};
export async function prepareMenuPhoto(file:File,compress:Compress=defaultCompress):Promise<Blob>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size===0||file.size>10*1024*1024)throw Error('Select a JPEG, PNG or WebP photo up to 10 MB.');
 const result=await compress(file);
 if(result.type!=='image/jpeg'||result.size===0||result.size>PHOTO_MAX_BYTES)throw Error('Photo could not be compressed to 64 KB. Try a smaller image.');
 return result;
}
