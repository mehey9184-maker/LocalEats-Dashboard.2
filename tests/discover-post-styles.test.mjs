import test from 'node:test';
import assert from 'node:assert/strict';
import {POST_STYLES,normalizePostStyle,postFields,upsertDraft,postStyleForKind,postCaptionSuggestion} from '../src/components/marketing/studio/post-model.mjs';
const item={id:'k',name:'Kota',price:25,description:'Chips and polony',imageUrl:'/kota.jpg'};
test('five distinct safe, compact choices and legacy styles',()=>{
 assert.equal(POST_STYLES.length,5);assert.equal(new Set(POST_STYLES.map(s=>s.id)).size,5);
 assert.equal(normalizePostStyle(undefined,'New dish'),'price');
 assert.equal(normalizePostStyle('not-a-style','Menu spotlight'),'photo');
 assert.equal(normalizePostStyle('split','Shop update'),'text');
});
test('photo-independent styles cannot silently add an image to a text post',()=>{
 assert.equal(postFields('Menu spotlight',item,'',true,'text').photo,false);
 assert.equal(postFields('Menu spotlight',item,'',true,'split').photo,true);
 assert.equal(postFields('Shop update',item,'Today we open at 10',true,'photo').photo,false);
 assert.equal(postStyleForKind('Shop update').length,3);
 assert.equal(postFields('Menu spotlight',item,'',true,'price').item.price,25);
});
test('suggested text uses menu detail not invented promotions or availability',()=>{
 assert.equal(postCaptionSuggestion(item,'Menu spotlight'),'Chips and polony');
 assert.equal(postCaptionSuggestion({...item,description:''},'New dish'),'Kota · R25.00');
 assert.equal(postCaptionSuggestion(item,'Shop update'),'');
});
test('saved style is retained when editing a draft and unknown styles recover safely',()=>{
 const rows=upsertDraft([{id:'a',style:'photo'}],{id:'a',style:'fresh',kind:'Menu spotlight'});
 assert.equal(rows.length,1);assert.equal(normalizePostStyle(rows[0].style,rows[0].kind),'fresh');
});

test('Discover photo is never selected by default or by an older unchecked reference',async()=>{
 const {choosePostPhoto,resolvePostPhoto,restorePostPhoto}=await import('../src/components/marketing/studio/post-model.mjs');
 assert.equal(resolvePostPhoto(item,'data:image/jpeg;base64,abcd',null),null);
 assert.equal(restorePostPhoto({itemId:item.id,photo:true},item),null);
 assert.equal(choosePostPhoto(item,'data:image/jpeg;base64,abcd','none'),null);
});
test('explicit menu and upload photos are separate, scoped and cannot fall back on changes',async()=>{
 const {choosePostPhoto,resolvePostPhoto,restorePostPhoto,persistPostPhoto}=await import('../src/components/marketing/studio/post-model.mjs');
 const upload='data:image/jpeg;base64,abcd',changed='data:image/jpeg;base64,efgh';
 const menu=choosePostPhoto(item,upload,'menu'),custom=choosePostPhoto(item,upload,'upload');
 assert.equal(resolvePostPhoto(item,upload,menu).url,item.imageUrl);
 assert.equal(resolvePostPhoto(item,upload,custom).url,upload);
 assert.equal(resolvePostPhoto(item,changed,custom),null);
 assert.equal(resolvePostPhoto(item,undefined,custom),null);
 assert.equal(resolvePostPhoto({...item,id:'another'},upload,custom),null);
 assert.equal(resolvePostPhoto({...item,imageUrl:'/changed.jpg'},upload,menu),null);
 assert.deepEqual(persistPostPhoto(custom),{photo:false});
 assert.deepEqual(persistPostPhoto(menu),{photo:true,photoRef:'/kota.jpg'});
 assert.deepEqual(restorePostPhoto({itemId:item.id,photo:true,photoRef:item.imageUrl},item),menu);
 assert.equal(restorePostPhoto({itemId:item.id,photo:true,photoRef:'/old.jpg'},item),null);
 assert.equal(choosePostPhoto(item,'https://external.example/track','upload'),null);
});
