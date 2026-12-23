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


test("mobile navigation fits all five controls, exposes selection and respects reduced motion",()=>{
 const nav=readFileSync(new URL("../src/components/MerchantMobileNavigation.tsx",import.meta.url),"utf8");
 assert.match(nav,/grid grid-cols-5/);
 assert.match(nav,/min-w-0 min-h-\[52px\]/);
 assert.match(nav,/text-\[11px\] leading-tight font-semibold/);
 assert.match(nav,/aria-current=\{isActive \? "page" : undefined\}/);
 assert.match(nav,/useReducedMotion/);
 assert.doesNotMatch(nav,/animate-pulse|min-w-\[64px\]/);
});

test("order overview reports real queue count, not estimated average or fake pause/printer controls",()=>{
 assert.match(orders,/Kitchen queue/);
 assert.doesNotMatch(orders,/Avg\. Prep Time|Kitchen is now |Opening printer settings/);
 assert.match(orders,/onTabChange\("dashboard"\)/);
 assert.match(orders,/onTabChange\("settings"\)/);
});
test("order reflow follows keyed position layout rather than artificial status mutation",()=>{
 const actions=read("src/components/PickupOrderActions.tsx"),board=read("src/components/OrdersStyleBoard.tsx");
 assert.match(orders,/layout:reduceOrderMotion\?false:"position"/);
 assert.match(orders,/duration:reduceOrderMotion\?0:0\.5/);
 assert.match(orders,/mode="popLayout" initial=\{false\}/);
 assert.match(board,/layout=\{reduced\?false:"position"\}/);
 assert.match(actions,/Loader2/);
 assert.ok(actions.indexOf("toast.success(action")>actions.indexOf("await MerchantApi.transitionPickupOrder"));
 assert.match(actions,/showServerConfirmation/);
});


test("Home has no duplicate pickup-orders button and retains useful activity access",()=>{
 assert.doesNotMatch(overview,/View pickup orders/i);
 assert.match(overview,/Recent Activity/);
});

test("dark-mode aliases are scoped and text has sufficient contrast on surfaces",()=>{
 const css=read("src/index.css");
 const scoped=css.slice(css.indexOf("  .dark {\n    color-scheme: dark;"));
 for(const name of ["lowest","low","high","highest"])assert.match(scoped,new RegExp("--color-surface-container-"+name+": var\\(--surface-container-"+name+"\\)"));
 const color=name=>scoped.match(new RegExp("--"+name+": (#[0-9a-f]{6})","i"))[1];
 const lum=c=>{const a=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4));return .2126*a[0]+.7152*a[1]+.0722*a[2]};
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 for(const bg of ["color-surface","surface-container-lowest","surface-container-high"]){
  assert.ok(ratio(color(bg),color("color-on-surface"))>=4.5);
  assert.ok(ratio(color(bg),color("color-on-surface-variant"))>=4.5);
 }
 assert.ok(ratio(color("color-primary"),color("color-on-primary"))>=4.5);
});
test("menu form labels, inline validation and focus are accessible without relaxing write gate",()=>{
 assert.match(menu,/htmlFor="menu-item-name"/);assert.match(menu,/htmlFor="menu-item-price"/);
 assert.match(menu,/aria-invalid=\{!!fieldErrors\.name\}/);
 assert.match(menu,/grid grid-cols-1 sm:grid-cols-2/);
 assert.match(menu,/className="le-menu-input"/);
 assert.match(menu,/Photo and other details/);
 assert.match(menu,/await MerchantApi.writeMenuItem/);
});


test("menu header only appears in list mode so edit forms do not duplicate actions",()=>{
 assert.match(menu,/activeMenuSection==="list"&&<div className="flex flex-col sm:flex-row/);
 assert.match(menu,/activeMenuSection==="list"&&<p className="text-xs text-on-surface-variant"/);
});
