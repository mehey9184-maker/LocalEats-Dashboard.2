import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';

async function loadUpload(readOnly=false){
 const result=await build({entryPoints:['src/lib/cloudinary.ts'],bundle:true,write:false,platform:'node',format:'cjs',define:{'import.meta.env':JSON.stringify({VITE_MERCHANT_PREVIEW_READ_ONLY:String(readOnly)})}});
 const module={exports:{}};
 new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
 return module.exports.uploadImageToCloudinary;
}
const photo=()=>new File([new Uint8Array([137,80,78,71])],'fixture.png',{type:'image/png'});
test('Cloudinary upload validates image, uses a deadline and saves only confirmed secure URLs',async t=>{
 const upload=await loadUpload();let calls=0,status=200,body={secure_url:'https://res.cloudinary.com/fixture/image/upload/menu.png'};
 t.mock.method(globalThis,'fetch',async(url,init)=>{calls++;assert.match(url,/^https:\/\/api\.cloudinary\.com\/v1_1\/.+\/image\/upload$/);assert.equal(init.method,'POST');assert.ok(init.signal);assert.equal(init.body.get('file').name,'fixture.png');return Response.json(body,{status});});
 assert.equal(await upload(photo()),body.secure_url);
 await assert.rejects(()=>upload(new File(['text'],'bad.txt',{type:'text/plain'})),/Select a JPEG/);
 assert.equal(calls,1);
 body={secure_url:'http://invalid.example/photo.png'};await assert.rejects(()=>upload(photo()),/secure image URL/);
 status=400;body={error:{message:'Fixture upload rejected'}};await assert.rejects(()=>upload(photo()),/Fixture upload rejected/);
 const disabled=await loadUpload(true);await assert.rejects(()=>disabled(photo()),/read-only/);
 assert.equal(calls,3);
});
