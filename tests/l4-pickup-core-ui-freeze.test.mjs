import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Original baseline: Merchant main 10556f752aa93622d5b20237ea3860ed2bd68f76.
// Owner approved Merchant polish and all seven friction refinements on 2026-12-23
// after reviewing Cloudflare preview ec9e50fd (no real orders or payments).
// Owner requested A Original and B Compact Orders views on 2026-12-23.
// Cloudflare d7cf0104 verified both layouts, shared synthetic status, and mobile choice.
// Only four deliberately changed presentation files receive exact new fingerprints;
// all unchanged layout fingerprints and order-authority checks remain.
// Protects source className sequences, not a substitute for pixel-level device acceptance.
const freeze={
 'src/App.tsx': [537,'41aa33c3'],
 'src/components/ShopProfile.tsx': [114,'34bb018d'],
 'src/components/OnboardingTour.tsx': [23,'1049ddad'],
 'src/components/MenuManagement.tsx': [117,'6d73211f'],
 'src/components/Marketing.tsx': [246,'f861fbf'],
 'src/components/OrdersFocusedWorkspace.tsx': [65,'c2dd9ee7'],
 'src/components/OrdersStyleBoard.tsx': [37,'6d104453'],
 'src/components/MerchantMobileNavigation.tsx': [16,'d4b4f33d'],
 'src/components/OrdersManagement.tsx': [649,'7dddde52'],
 'src/components/DashboardOverview.tsx': [257,'9df9e86d'],
 'src/components/OrderArrival.tsx': [4,'36a23be7'],
};
function fingerprint(source,path){
 const classes=(source.match(/className=(?:\{[^}]*\}|["'][^"']*["'])/g)||[]).map(x=>x.replace(/\s+/g,' '));
 const text=classes.join('\n');
 let hash=2166136261;
 for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619)>>>0;}
 return [classes.length,(hash>>>0).toString(16)];
}
for(const [path,expected] of Object.entries(freeze)){
 test('Approved merchant layout classes preserved: '+path,()=>{
  const actual=fingerprint(readFileSync(path,'utf8'),path);
  assert.deepEqual(actual,expected);
 });
}
test('Original merchant tour remains; isolated fictional workshop never imported',()=>{
 const app=readFileSync('src/App.tsx','utf8');
 const tour=readFileSync('src/components/OnboardingTour.tsx','utf8');
 assert.match(tour,/Welcome to LocalEats Merchant!/);
 assert.doesNotMatch(app,/preview\/merchant-workshop|l4-r1g-cloudflare-workshop/);
});
