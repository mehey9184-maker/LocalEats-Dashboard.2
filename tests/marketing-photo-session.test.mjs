import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/components/marketing/studio/normalize.mjs';
const rows=[{id:'a',name:'Kota',imageUrl:'/old.jpg',price:25},{id:'b',name:'Burger',imageUrl:'',price:30}];
test('temporary photos apply only to existing items and only in their own shop scope',()=>{
 const photos=new Map([['a','data:image/jpeg;base64,abcd'],['missing','data:image/jpeg;base64,abcd']]);
 const next=model.withSessionPhotos(rows,photos);
 assert.equal(next[0].imageUrl,'data:image/jpeg;base64,abcd');
 assert.equal(next[0].sessionPhoto,true);assert.equal(next.length,2);assert.equal(rows[0].imageUrl,'/old.jpg');
 assert.equal(model.withSessionPhotos(rows,new Map())[0].imageUrl,'/old.jpg');
});
test('invalid arbitrary URLs cannot enter via temporary photo state',()=>{
 assert.equal(model.withSessionPhotos(rows,new Map([['a','https://evil.test/track']]))[0].imageUrl,'/old.jpg');
 assert.equal(model.withSessionPhotos(rows,new Map([['a','data:image/svg+xml;base64,abcd']]))[0].imageUrl,'/old.jpg');
});
test('file preflight refuses unsupported or large inputs and bounds dimensions',()=>{
 assert.equal(model.checkPhotoFile({type:'image/jpeg',size:1024}),true);
 assert.throws(()=>model.checkPhotoFile({type:'image/svg+xml',size:1024}));
 assert.throws(()=>model.checkPhotoFile({type:'image/jpeg',size:25*1024*1024}));
 assert.deepEqual(model.photoDimensions(4000,3000),{width:1280,height:960});
 assert.throws(()=>model.photoDimensions(100000,100000));
});
test('automatic enhancement brightens dark scenes, protects highlights and avoids amplifying flat noise',()=>{
 const dark=new Uint8ClampedArray([30,40,50,255,40,50,60,255,60,70,80,255,90,100,110,255]);
 const bright=new Uint8ClampedArray([235,240,245,255,250,250,250,255,229,230,231,255,219,220,221,255]);
 const darkOut=model.enhancePixels(dark,2,2);
 assert.ok(darkOut[0]>dark[0]);assert.ok(darkOut[0]<darkOut[1]&&darkOut[1]<darkOut[2]);assert.equal(darkOut[3],255);
 const brightOut=model.enhancePixels(bright,2,2);assert.ok(brightOut[0]<=bright[0]);assert.ok(brightOut[4]<255);
 const normal=new Uint8ClampedArray([128,128,128,255,129,129,129,255,127,127,127,255,128,128,128,255]);
 const normalOut=model.enhancePixels(normal,2,2);assert.ok(Math.abs(normalOut[0]-128)<8);
});

test('sniff real image signatures even without file extensions and refuse SVG or HTML',()=>{
 assert.equal(model.detectPhotoType(Uint8Array.of(255,216,255,224)),'image/jpeg');
 assert.equal(model.detectPhotoType(Uint8Array.of(137,80,78,71,13,10,26,10)),'image/png');
 assert.equal(model.detectPhotoType(Uint8Array.of(82,73,70,70,0,0,0,0,87,69,66,80)),'image/webp');
 assert.throws(()=>model.detectPhotoType(new TextEncoder().encode('<svg')));
});

test('photo picker and all pane keys are distinct, so React cannot retain a previous shop editor',async()=>{const {readFileSync}=await import('node:fs');const app=readFileSync('src/components/marketing/studio/ApprovedMarketingStudio.tsx','utf8');for(const key of ['photos','menu','qr','posts'])assert.ok(app.includes('key={scoped+":'+key+'"}'));});
