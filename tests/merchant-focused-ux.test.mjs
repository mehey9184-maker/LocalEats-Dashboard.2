import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(p, 'utf8');
const orders = read('src/components/OrdersManagement.tsx');
const overview = read('src/components/DashboardOverview.tsx');
const menu = read('src/components/MenuManagement.tsx');
const settings = read('src/App.tsx');
test('active queues do not force empty desktop lanes to 420px', () => {
  assert.doesNotMatch(orders, /lg:min-h-\[420px\]/);
  assert.match(orders, /No new orders<\/div>/);
});
test('single storefront avoids duplicate bulk action, completed setup actions are hidden', () => {
  assert.match(overview, /\{shops.length > 1 && \(/);
  assert.match(overview, /tasks.filter\(task => !task.completed\).map/);
  assert.match(overview, /if \(hasShop && hasOperatingHours && hasMenu\) return null/);
});
test('menu search and categories come from current menu, not internal library labels', () => {
  assert.doesNotMatch(menu, /Instant Fuse.js Search|Fuse Indexed|Eggs Menu/);
  assert.match(menu, /Search by name, description or category/);
  assert.match(menu, /!categories.includes\(filterCategory\)/);
});
test('notification preferences have names and recoverable inactive copy', () => {
  assert.match(settings, /aria-label="Sound alerts"\s+aria-checked=\{soundAlerts\}/);
  assert.match(settings, /aria-label="Dark mode"\s+aria-checked=\{darkMode\}/);
  assert.match(settings, /aria-label="Alert volume"/);
  assert.match(settings, /Allow notifications in your browser and device settings/);
});
