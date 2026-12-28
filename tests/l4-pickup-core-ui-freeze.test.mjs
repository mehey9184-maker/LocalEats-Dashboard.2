import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Original baseline: Merchant main 10556f752aa93622d5b20237ea3860ed2bd68f76.
// Owner approved Merchant polish and all seven friction refinements on 2026-12-23
// after reviewing Cloudflare preview ec9e50fd (no real orders or payments).
// Owner requested A Original and B Compact Orders views on 2026-12-23.
// Cloudflare d7cf0104 verified both layouts, shared synthetic status, and mobile choice.
// Owner approved the combined spacing, proportional shapes, compact pills, contextual
// notices and navigation preview on 2026-12-23. Eight reviewed presentation files
// receive exact new fingerprints; all unaffected fingerprints and assertions remain.
// Owner requested fewer decorative boxes on 2026-12-24: update only the Menu title
// row and Marketing static discount helper class fingerprints; count stays fixed.
// Protects source className sequences, not a substitute for pixel-level device acceptance.
// Medium owner-directed repairs: truthful order coverage, menu recovery text and bounded pills, stale-print status. Keep all unaffected fingerprints exact.
// 2026-12-26 pickup rehearsal: exact one added visible label class in each affected file; all other fingerprints remain unchanged.
// LE-UX-M01: owner-approved Home redundant card removal, wrapping and action hit targets; Orders controls and compact count copy.
const freeze={
 // Owner-approved update dialog: compact notice and modal only; all unaffected fingerprints remain exact.
 // Approved High reliability repair: two warning styles extracted verbatim, staged updater adds guarded status.
 // Owner approved exact combined Settings directory and Orders preview e9e790be on 2026-12-28.
 // App layout alone changes; existing Orders and all other component fingerprints stay fixed.
 'src/App.tsx': [503,'6d03f00d'],
 'src/components/MerchantOrderReadWarning.tsx': [2,'594beb14'],
 'src/components/MerchantUpdateProgress.tsx': [26,'31a4849a'],
 'src/components/ShopProfile.tsx': [101,'c3a5016e'],
 'src/components/OnboardingTour.tsx': [23,'1049ddad'],
 // Failed menu read only. Replace two notices with one group, its text and a retry button.
 'src/components/MenuManagement.tsx': [122,'8427cd81'],
 'src/components/Marketing.tsx': [246,'13f2c59f'],
 // Owner accepted Cloudflare 3f3631b6 Compact mobile v2 on 2026-12-28.
 // Exact reviewed Orders fingerprints remain unchanged by the subsequent Settings approval.
 'src/components/OrdersFocusedWorkspace.tsx': [79,'6d029357'],
 // F1 owner-approved: remove redundant mobile-only stage tabs and hide only empty mobile lanes.
 // Compact payment label moved unchanged into PickupOrderActions to share its pending state.
 'src/components/OrdersStyleBoard.tsx': [32,'809dce7f'],
 'src/components/MerchantMobileNavigation.tsx': [16,'7d07c90f'],
 'src/components/OrdersManagement.tsx': [657,'95b8c005'],
 'src/components/DashboardOverview.tsx': [253,'b494637c'],
 'src/components/OrderArrival.tsx': [5,'fd3c4664'],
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
