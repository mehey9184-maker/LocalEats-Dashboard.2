import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Baseline fingerprint: existing approved Merchant main 10556f752aa93622d5b20237ea3860ed2bd68f76.
// Protects source className sequences, not a substitute for pixel-level device acceptance.
const freeze={
 'src/App.tsx': [553,'4d319062'],
 'src/components/ShopProfile.tsx': [114,'34bb018d'],
 'src/components/OnboardingTour.tsx': [23,'1049ddad'],
 'src/components/MenuManagement.tsx': [107,'6774eb7e'],
 'src/components/Marketing.tsx': [246,'f861fbf'],
 'src/components/OrdersFocusedWorkspace.tsx': [61,'7dde5f4c'],
 'src/components/OrdersStyleBoard.tsx': [37,'e4dca70c'],
};
function fingerprint(source,path){
 const classes=(source.match(/className=(?:\{[^}]*\}|["'][^"']*["'])/g)||[]).map(x=>x.replace(/\s+/g,' '));
 // Only the three owner-approved Step 4 top-nav anti-overlap corrections are
 // exempted. Normalize them to their original signatures; every other class
 // is still checked against the original 553-entry fingerprint.
 if(path==='src/App.tsx'){
  for(const [index,previous] of [[101,'absolute left-0 z-10 w-7 h-7'],[109,'absolute right-0 z-10 w-7 h-7']]){
   assert.match(classes[index],/^className="relative shrink-0 z-10 w-8 h-8 /);
   classes[index]=classes[index].replace('relative shrink-0 z-10 w-8 h-8',previous);
  }
  assert.equal(classes[103],'className="flex-1 min-w-0 flex items-center justify-start gap-2 overflow-x-auto hide-scrollbar px-1 whitespace-nowrap scroll-smooth"');
  // Approved Step 3: only the two perpetual update animations were removed.
  assert.equal(classes[539],'className="text-white"');
  classes[539]='className="animate-spin text-white"';
  assert.equal(classes[541],'className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75"');
  classes[541]='className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"';
  classes[103]='className="flex-1 flex items-center justify-start gap-2 overflow-x-auto hide-scrollbar px-7 whitespace-nowrap scroll-smooth"';
 }
 const text=classes.join('\n');
 let hash=2166136261;
 for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619)>>>0;}
 return [classes.length,(hash>>>0).toString(16)];
}
for(const [path,expected] of Object.entries(freeze)){
 test('Original merchant layout classes preserved: '+path,()=>{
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
