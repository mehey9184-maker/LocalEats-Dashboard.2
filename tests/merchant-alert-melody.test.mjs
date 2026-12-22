import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const app=readFileSync('src/App.tsx','utf8'),hook=readFileSync('src/hooks/useKitchenAlerter.ts','utf8');
test('selected melody is the only automatic order sound; legacy preference maps to calm',async()=>{
 assert.match(app,/useKitchenAlerter\(orders, false\)/);
 assert.match(hook,/alarmEnabled && hasPendingOrder && isAudioEnabled/);
 const {merchantAlertStyle}=await import('../src/services/merchantAlertAudio.ts');
 assert.equal(merchantAlertStyle('modern'),'calm');assert.equal(merchantAlertStyle('friendly'),'friendly');assert.equal(merchantAlertStyle('sparkle'),'sparkle');assert.equal(merchantAlertStyle(null),'calm');
 assert.doesNotMatch(app,/assets\.mixkit\.co/);
});
test('view, scope changes, mute and received order state silence only their active alert',async()=>{
 const {createMerchantAlertAudio}=await import('../src/services/merchantAlertAudio.ts');
 const a=createMerchantAlertAudio();let old=0,newer=0;
 const first=a.start('a',new Set(['first']),()=>({pause(){old++}}));
 const second=a.start('a',new Set(['second']),()=>({pause(){newer++}}));
 assert.equal(old,1);first();assert.equal(newer,0);
 a.reconcile('a',new Set(['second']),true);assert.equal(newer,0);
 a.acknowledge();assert.equal(newer,1);second();assert.equal(newer,1);
 a.start('a',new Set(['third']),()=>({pause(){newer++}}));a.reconcile('b',new Set(['third']),true);assert.equal(newer,2);
 a.start('b',new Set(['fourth']),()=>({pause(){newer++}}));a.reconcile('b',new Set(['fourth']),false);assert.equal(newer,3);
 assert.match(app,/merchantAlertAudio\.current\.acknowledge\(\)/);
});
