import test from 'node:test';import assert from 'node:assert/strict';
test('only small supported browser photos are compressed, and output is strictly bounded',async()=>{
 const {prepareMenuPhoto}=await import('../src/services/menuPhotoCompression.ts');
 let calls=0;
 const compressor=async()=>{calls++;return new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'})};
 const original=new File(['photo-data'],'meal.png',{type:'image/png'});
 const output=await prepareMenuPhoto(original,compressor);assert.equal(output.type,'image/jpeg');assert.equal(calls,1);
 await assert.rejects(()=>prepareMenuPhoto(new File(['<svg>'],'fake.svg',{type:'image/svg+xml'}),compressor),/JPEG, PNG or WebP/);assert.equal(calls,1);
 await assert.rejects(()=>prepareMenuPhoto(original,async()=>new Blob([new Uint8Array(65537)],{type:'image/jpeg'})),/64 KB/);
});
test('photo saving stays behind exact verified pilot capability and authoritative cache invalidation',async()=>{
 const {readFileSync}=await import('node:fs');
 const ui=readFileSync('src/components/MenuManagement.tsx','utf8'),api=readFileSync('src/services/MerchantApi.ts','utf8');
 assert.match(ui,/menu_photos_enabled!==true/);assert.match(ui,/prepareMenuPhoto\(file\)/);assert.match(ui,/MerchantApi\.writeMenuPhoto/);
 assert.doesNotMatch(ui,/uploadImageToCloudinary/);assert.match(api,/\/api\/v1\/merchant\/menu\/photo/);assert.match(api,/menuCache\.invalidate\(scope\);menuProof=null/);
});
