import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
test('do not prompt when already on the current worker or after dismissing that same version',async()=>{
 const {newerMerchantBuild}=await import('../src/utils/appUpdate.ts');
 assert.equal(newerMerchantBuild('build-b','build-b',null),null);
 assert.equal(newerMerchantBuild('build-a','build-b','build-b'),null);
 assert.equal(newerMerchantBuild('build-a','build-c','build-b'),'build-c');
 assert.equal(newerMerchantBuild('build-a',null,null),null);
 const app=readFileSync('src/App.tsx','utf8'),sw=readFileSync('src/sw.ts','utf8');
 assert.match(app,/newerMerchantBuild\(/);assert.match(app,/merchant-dismissed-build/);
 assert.match(sw,/merchant-app-build/);
 const notice=app.slice(app.indexOf('Update Notifier Floating Button'),app.indexOf('Legal & Privacy POPIA Trigger'));
 assert.doesNotMatch(notice,/animate-spin|animate-ping/);
});
