import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMenu} from '../src/components/marketing/studio/normalize.mjs';
test('marketing accepts only available, valid, owned-shop menu rows',()=>{
 const rows=normalizeMenu('a',[{id:'1',shop_id:'a',name:'Kota',price:25,is_available:true,image_url:'https://example.test/kota.jpg'},{id:'2',shop_id:'b',name:'other',price:99,is_available:true},{id:'3',shop_id:'a',name:'not available',price:12,is_available:false},{id:'4',shop_id:'a',name:'invalid',price:null,is_available:true}]);
 assert.deepEqual(rows.map(r=>[r.id,r.name,r.price]),[['1','Kota',25]]);
});
test('no shop means no rows and unsupported URLs are not rendered',()=>{
 assert.equal(normalizeMenu('',[{shop_id:''}]).length,0);
 assert.equal(normalizeMenu('a',[{id:'1',shop_id:'a',name:'Kota',price:25,is_available:true,image_url:'javascript:alert(1)'}])[0].imageUrl,'');
});
