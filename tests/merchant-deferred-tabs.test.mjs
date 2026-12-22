import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
test('only the selected dashboard feature module is imported at runtime',()=>{
 for(const name of ['DashboardOverview','MenuManagement','OrdersManagement','Marketing','Coupons','Insights','PaymentHistory']){
  assert.match(app,new RegExp('const '+name+' = React\\.lazy\\(\\(\\) => import\\('));
  assert.doesNotMatch(app,new RegExp('import \\{ '+name+' \\} from'));
 }
 assert.match(app,/<React.Suspense fallback=\{<DashboardSkeleton \/>\}>/);
});
