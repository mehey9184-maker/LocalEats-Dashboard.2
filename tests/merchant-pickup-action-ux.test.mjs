import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('src/components/OrdersManagement.tsx','utf8');
test('pickup cards cannot also mount an action group via the rider badge',()=>{
 assert.match(src,/const renderRiderStatusBadge = \(order: Order\) => \{\s*if \(isPickupOrder\(order\)\) return null;/);
 assert.equal((src.match(/\{isPickupOrder\(order\) \? <PickupOrderActions order=\{order\} testShop=\{isNamedTestShop\(currentShop,order\)\} queueSummary\/>/g)||[]).length,3);
});
