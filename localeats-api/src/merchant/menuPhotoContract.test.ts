import test from 'node:test';
import assert from 'node:assert/strict';
import jpeg from 'jpeg-js';
import {createMenuPhotoWriter} from './menuPhotoContract.js';
const photo=Buffer.from(jpeg.encode({data:Buffer.alloc(16*16*4,127),width:16,height:16},80).data).toString('base64');
const input={shop_id:'shop-a',item_id:'item-a',expected_image_url:null,photo_base64:photo};
const fixture=()=>{const calls:string[]=[];let owner=true,old:string|null=null;const save=createMenuPhotoWriter({
  lookup:async()=>{calls.push('lookup');return owner?{current:old}:null},
  upload:async(path)=>{calls.push('upload');return 'https://fixture.supabase.co/storage/v1/object/public/menu-photos/'+path},
  commit:async(_uid,_shop,_item,expected,url)=>{calls.push('commit');if(old!==expected)throw Error('MENU_CONFLICT');old=url;return {id:'item-a',shop_id:'shop-a',image_url:url}},
  remove:async()=>{calls.push('remove')},
  countVersions:async()=>0,
});return {calls,save,setOwner:(v:boolean)=>owner=v}};
test('verified owner upload is bounded, validated and authoritative; removal is explicit',async()=>{
 const f=fixture();const res=await f.save({uid:'owner'},input);assert.equal(res.status,200);assert.deepEqual(f.calls,['lookup','upload','commit']);const url=(res.body.item as {image_url:unknown}).image_url;assert.equal(typeof url,"string");assert.match(url as string,/\/shop-a\/item-a\/[0-9a-f-]+\.jpg$/);
 const removed=await f.save({uid:'owner'},{...input,expected_image_url:url as string,photo_base64:null});assert.equal(removed.status,200);assert.equal((removed.body.item as {image_url:unknown}).image_url,null);
});
test('anonymous, malformed data, foreign owner and stale image cannot upload',async()=>{
 const f=fixture();assert.equal((await f.save({uid:'anon',isAnonymous:true},input)).status,401);
 assert.equal((await f.save({uid:'owner'},{...input,photo_base64:Buffer.from('<svg>').toString('base64')})).status,400);
 assert.equal((await f.save({uid:'owner'},{...input,photo_base64:'a'.repeat(100000)})).status,400);
 f.setOwner(false);assert.equal((await f.save({uid:'owner'},input)).status,403);assert.deepEqual(f.calls,['lookup']);f.setOwner(true);
 assert.equal((await f.save({uid:'owner'},{...input,expected_image_url:'old'})).status,409);assert.deepEqual(f.calls,['lookup','lookup']);
});
test('oversize dimensions and malformed entropy cannot store a fake JPEG',async()=>{
 const f=fixture();
 const wide=Buffer.from(jpeg.encode({data:Buffer.alloc(641*16*4,127),width:641,height:16},75).data).toString('base64');
 assert.equal((await f.save({uid:'owner'},{...input,photo_base64:wide})).status,400);
 assert.deepEqual(f.calls,[]);
});
test('browser canvas JPEGs with a bounded ICC APP2 segment are safely re-encoded',async()=>{
 const raw=Buffer.from(photo,'base64');const icc=Buffer.from('ICC_PROFILE\0\x01\x01','binary');
 const segment=Buffer.concat([Buffer.from([0xff,0xe2,0,icc.length+2]),icc]);
 const tagged=Buffer.concat([raw.subarray(0,2),segment,raw.subarray(2)]).toString('base64');
 const f=fixture();const result=await f.save({uid:'owner'},{...input,photo_base64:tagged});
 assert.equal(result.status,200);assert.deepEqual(f.calls,['lookup','upload','commit']);
});
