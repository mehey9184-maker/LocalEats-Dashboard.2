import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const orders=readFileSync('src/components/OrdersManagement.tsx','utf8');
const board=readFileSync('src/components/OrdersFocusedWorkspace.tsx','utf8');
const menu=readFileSync('src/components/MenuManagement.tsx','utf8');
test('print selection is opt-in and checked rows have a visible count',()=>{assert.match(orders,/Print orders/);assert.match(orders,/printSelectionMode && order.status/);assert.match(orders,/Print selected \(\{printableSelection.length\}\)/);assert.match(orders,/printableSelection/);});
test('active and historical filters are mutually appropriate, filtered empty is honest',()=>{assert.match(orders,/viewMode === "active"\s*\? \["All", "pending", "preparing", "ready"\]\s*: \["All", "completed", "cancelled"\]/);assert.match(orders,/No matching orders/);assert.match(orders,/setFilterStatus\("All"\)/);});
test('oldest orders first, manual sort remains available',()=>{assert.match(orders,/useState<"asc" \| "desc">\("asc"\)/);assert.match(board,/return pa-pb\|\|dateValue\(a\)-dateValue\(b\)/);});
test('dead controls are absent, tags folded, unsupported menu controls replaced with read-only facts',()=>{assert.doesNotMatch(orders,/Notification Center coming soon|Clear All Orders \(Reset\)|Clear all orders|Test Alert Speaker/);assert.match(orders,/Order tags/);assert.doesNotMatch(menu,/id="unlimitedStock"|Dietary flags are read-only<\/label>/);assert.match(menu,/Existing dietary information/);});
