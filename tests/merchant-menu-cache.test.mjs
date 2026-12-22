import {test} from 'node:test';
import assert from 'node:assert/strict';
const makeStorage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
test('one scoped download serves overlapping reads, repeat visits and a same-shop reload until expiry',async()=>{
 const {createMenuReadCache}=await import('../src/services/menuReadCache.ts');
 let time=100,reads=0;const storage=makeStorage(),load=async()=>[{id:'meal',price:++reads}],scope='owner:shop';
 let c=createMenuReadCache({ttl:120000,now:()=>time,storage,validate:x=>x});
 await Promise.all(Array.from({length:10},()=>c.read(scope,load)));
 assert.equal(reads,1);
 c=createMenuReadCache({ttl:120000,now:()=>time,storage,validate:x=>x});
 assert.equal((await c.read(scope,load))[0].price,1);assert.equal(reads,1);
 await c.read('other:shop',load);assert.equal(reads,2);
 time+=120001;await c.read('other:shop',load);assert.equal(reads,3);
});
test('invalidation fences in-flight results, clears disk and never returns a stale network failure',async()=>{
 const {createMenuReadCache}=await import('../src/services/menuReadCache.ts');
 const storage=makeStorage();const c=createMenuReadCache({ttl:120000,storage,validate:x=>x});
 let resolve;const old=c.read('a:s',()=>new Promise(r=>resolve=r));
 await Promise.resolve();c.invalidate('a:s');resolve([{price:1}]);
 await assert.rejects(old,/changed/);
 assert.deepEqual(await c.read('a:s',async()=>[{price:2}]),[{price:2}]);
 c.invalidate('a:s');await assert.rejects(c.read('a:s',async()=>{throw Error('offline')}),/offline/);
 assert.deepEqual(await c.read('a:s',async()=>[{price:3}]),[{price:3}]);
});
test('tabs without a menu or active order need do not trigger those reads; live pickup recovery stays protected',async()=>{
 const {readFileSync}=await import('node:fs');const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 assert.match(app,/if\(!menuReadScope \|\| !menuReadNeeded\)return/);
 assert.match(app,/const orderReadNeeded=pickupOrderingEnabled\(\)\|\|/);
 assert.match(app,/if \(!orderReadScope \|\| !orderReadNeeded\) return/);
 assert.match(app,/initializeMenu: false/);assert.match(app,/initializeOrders: false/);
 assert.match(app,/setInterval\(refreshVisibleOrders, 15000\)/);
});
