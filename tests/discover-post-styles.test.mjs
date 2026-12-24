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
