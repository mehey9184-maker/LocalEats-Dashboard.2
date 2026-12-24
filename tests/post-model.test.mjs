import test from 'node:test';
import assert from 'node:assert/strict';
import {postFields,upsertDraft} from '../src/components/marketing/studio/post-model.mjs';
const meal={id:'k1',name:'Kota',price:25,description:'Cheese',imageUrl:'/kota.webp'};
test('shop announcement excludes previous item entirely',()=>assert.deepEqual(postFields('Shop update',meal,'Open later',true),{item:null,itemId:'',caption:'Open later',photo:false,ready:true,style:'text'}));
test('blank shop update cannot be saved',()=>assert.equal(postFields('Shop update',meal,'  ',true).ready,false));
test('bold price can use a genuine selected photo',()=>assert.equal(postFields('New dish',meal,'',true).photo,true));
test('no photo, missing menu or invalid price remains honest',()=>{assert.equal(postFields('Menu spotlight',{...meal,imageUrl:''},'',true).photo,false);assert.equal(postFields('Menu spotlight',null,'',true).ready,false);assert.equal(postFields('Menu spotlight',{...meal,price:NaN},'',true).ready,false)});
test('editing replaces only matching draft',()=>assert.deepEqual(upsertDraft([{id:'a'},{id:'b'}],{id:'b',caption:'updated'}),[{id:'b',caption:'updated'},{id:'a'}]));
