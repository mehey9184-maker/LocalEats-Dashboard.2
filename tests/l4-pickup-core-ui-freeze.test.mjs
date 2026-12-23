import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Original baseline: Merchant main 10556f752aa93622d5b20237ea3860ed2bd68f76.
// Owner approved Merchant polish and all seven friction refinements on 2026-12-23
// after reviewing Cloudflare preview ec9e50fd (no real orders or payments).
// Only changed presentation files receive new exact fingerprints. Original
// ShopProfile, OnboardingTour, Marketing and OrdersFocusedWorkspace hashes remain.
// Protects source className sequences, not a substitute for pixel-level device acceptance.
const freeze={
 'src/App.tsx': [537,'41aa33c3'],
 'src/components/ShopProfile.tsx': [114,'34bb018d'],
 'src/components/OnboardingTour.tsx': [23,'1049ddad'],
 'src/components/MenuManagement.tsx': [117,'6d73211f'],
 'src/components/Marketing.tsx': [246,'f861fbf'],
 'src/components/OrdersFocusedWorkspace.tsx': [61,'7dde5f4c'],
 'src/components/OrdersStyleBoard.tsx': [37,'4aaf2a70'],
 'src/components/MerchantMobileNavigation.tsx': [16,'503e4af3'],
 'src/components/OrdersManagement.tsx': [644,'e3ccb70e'],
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
