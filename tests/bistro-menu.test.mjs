import test from 'node:test';import assert from 'node:assert/strict';
import {bistroColumns,bistroLeaderBounds,groupRows,paginate,loadDesign,thumbnailRows} from '../src/components/marketing/studio/menu-studio-model.mjs';
test('classic menu uses two columns on larger A4 menus, one on compact paper',()=>{
 assert.equal(bistroColumns('a4',4),1);assert.equal(bistroColumns('a4',20),2);assert.equal(bistroColumns('a5',50),1);
});
test('leaders never cross names or prices even with long names',()=>{
 assert.deepEqual(bistroLeaderBounds(10,20,80,12),{from:32,to:66});assert.equal(bistroLeaderBounds(10,59,80,12),null);
});
test('classic layout can be selected without a hero or thumbnails',()=>{
 assert.equal(loadDesign({template:'bistro',hero:false}).template,'bistro');assert.equal(thumbnailRows([{id:'a',imageUrl:'/x.jpg'}],null,true,'bistro').length,0);
});
test('50 rows paginate into balanced printable columns without omissions',()=>{
 const rows=Array.from({length:50},(_,i)=>({id:String(i),name:'Item '+i,price:i+1,category:'Cat '+Math.floor(i/10)}));
 const columns=paginate(groupRows(rows),()=>9,180,180,9);
 assert.deepEqual(columns.flat().filter(r=>r.type==='item').map(r=>r.item.id),rows.map(r=>r.id));
 assert.ok(columns.every(col=>col.reduce((s,r)=>s+(r.type==='heading'?9:r.height),0)<=180));
});
test('classic accent ink remains readable on white for arbitrary merchant selection',async()=>{
 const {bistroInk}=await import('../src/components/marketing/studio/menu-studio-model.mjs');
 assert.equal(bistroInk('#ffffff'),'#27231F');assert.equal(bistroInk('#9A3412'),'#9A3412');assert.equal(bistroInk('#ffff00'),'#27231F');
});
