import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const store=()=>{const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}};
const now=Date.parse('2026-12-26T18:00:00Z');

test('details notice stays usable on blocked Orders; only confirmed dialog Update now may start update',()=>{
 const app=read('src/App.tsx');
 assert.match(app,/<MerchantUpdateNotice[\s\S]*onOpen=\{[^}]*setUpdateDialogOpen\(true\)/);
 assert.doesNotMatch(app,/disabled=\{updateBusy\|\|!!updateReason\}/);
 assert.match(app,/<MerchantUpdateProgress[\s\S]*onUpdate=\{[^}]*handleMerchantUpdate/);
 assert.match(app,/const safe=\(\)=>!!uid&&firebaseAuth.currentUser\?\.uid===uid&&!merchantUpdateBlockReason/);
 assert.match(app,/await applyMerchantUpdate[\s\S]*if\(!safe\(\)\)throw Error[\s\S]*rememberMerchantUpdate[\s\S]*window.location.reload\(\)/);
 assert.match(app,/readMerchantWorkerBuild\(controller,window.location.origin\).then\(build=>[\s\S]*confirmMerchantUpdateMarker\(storage,running,container.controller===controller\?build:null\)/);
 assert.match(read('src/components/MerchantUpdateProgress.tsx'),/disabled=\{!complete&&\(!available\|\|!!reason\)\}/);
 assert.doesNotMatch(read('src/components/MerchantUpdateProgress.tsx'),/window.location.reload|applyMerchantUpdate|serviceWorker/);
});
test('percentage is only from bounded actual checked-file counts, never for unknown or invalid progress',async()=>{
 const {merchantCheckedPercentage}=await import('../src/utils/merchantUpdatePresentation.ts');
 assert.equal(merchantCheckedPercentage(null),null);
 assert.equal(merchantCheckedPercentage({checked:1,total:3}),33);
 assert.equal(merchantCheckedPercentage({checked:3,total:3}),100);
 for(const progress of [{checked:4,total:3},{checked:-1,total:4},{checked:1,total:0},{checked:1.5,total:4},{checked:1,total:301}])assert.equal(merchantCheckedPercentage(progress),null);
});
test('completion marker requires exact current bundle and controlling worker, expires, consumes once, no fabricated completion',async()=>{
 const {rememberMerchantUpdate,readMerchantUpdateMarker,confirmMerchantUpdateMarker}=await import('../src/utils/merchantUpdatePresentation.ts');
 const s=store();
 assert.equal(rememberMerchantUpdate(s,'old-build','new-build',now),true);
 assert.equal(readMerchantUpdateMarker(s,'old-build',now),null);
 assert.equal(readMerchantUpdateMarker(s,'new-build',now),null,'mismatched marker cleared');
 rememberMerchantUpdate(s,'old-build','new-build',now);
 assert.equal(readMerchantUpdateMarker(s,'new-build',now)?.target,'new-build');
 assert.equal(confirmMerchantUpdateMarker(s,'new-build','other-build',now),false);
 assert.equal(readMerchantUpdateMarker(s,'new-build',now),null);
 rememberMerchantUpdate(s,'old-build','new-build',now);
 assert.equal(confirmMerchantUpdateMarker(s,'new-build','new-build',now),true);
 assert.equal(confirmMerchantUpdateMarker(s,'new-build','new-build',now),false);
 rememberMerchantUpdate(s,'old-build','new-build',now);
 assert.equal(readMerchantUpdateMarker(s,'new-build',now+11*60_000),null);
 assert.equal(rememberMerchantUpdate(s,'same','same',now),false);
 assert.equal(rememberMerchantUpdate({...s,setItem(){throw Error('blocked')}},'old-build','new-build',now),false);
});
