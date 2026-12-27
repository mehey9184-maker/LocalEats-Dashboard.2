import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {pickupCsvCell} from "../src/services/merchantHomePickup.ts";
import * as presentation from '../src/services/merchantOrderPresentation.ts';
const row={id:'x',shop_id:'qa-shop',product_name:'=HYPERLINK("bad")',customer_name:'@name',total_price:25,status:'pending',created_at:'2026-12-26T22:05:00Z',address:null,city:undefined};
const read=p=>readFileSync(p,'utf8');
test('spreadsheet escapes formulas and commas, handles absent fields and records separate SAST rows',()=>{
 const text=presentation.merchantOrdersCsv([row,{...row,id:'y',product_name:'Braai, roll',customer_name:'A "name"',address:'2 Main',city:'Town'}]);
 const lines=text.split('\r\n');
 assert.equal(lines.length,3);
 assert.equal(pickupCsvCell("\u0000\t =1+2"), "\"'\u0000\t =1+2\"");
 assert.equal(lines[0],'"Order ID","Product Name","Total Price","Status","Date (SAST)","Customer","Address"');
 assert.equal(lines[1],'"x","\'=HYPERLINK(""bad"")","25","pending","2026-12-27 00:05:00","\'@name",""');
 assert.equal(lines[2],'"y","Braai, roll","25","pending","2026-12-27 00:05:00","A ""name""","2 Main, Town"');
});
test('exports require fresh shop-scoped confirmed data, exclude fake/foreign records and preserve selected row order',()=>{
 const rows=[row,{...row,id:'foreign',shop_id:'other'},{...row,id:'FAKE-L1C3-1'},{...row,id:'z'}];
 assert.deepEqual(presentation.verifiedOrderExportRows('fresh',rows,'qa-shop').map(x=>x.id),['x','z']);
 for(const state of ['failed','unverified']) assert.equal(presentation.verifiedOrderExportRows(state,rows,'qa-shop'),null);
 assert.equal(presentation.verifiedOrderExportRows('fresh',rows,null),null);
});
test('compact fulfillment lane honors search and stage and its displayed rows are the export selection',()=>{
 const entries=[{kind:'real',order:{...row,id:'ready',product_name:'Kota'}}];
 const terminals=[{kind:'real',order:{...row,id:'done',product_name:'Kota',status:'completed'}},{kind:'real',order:{...row,id:'other',product_name:'Braai',status:'completed'}}];
 assert.deepEqual(presentation.compactCompletedEntries(terminals,'all','active','kota').map(x=>x.order.id),['done']);
 assert.deepEqual(presentation.compactCompletedEntries(terminals,'ready','active','kota'),[]);
 assert.deepEqual(presentation.compactCompletedEntries(terminals,'all','history','kota'),[]);
 assert.deepEqual(presentation.compactVisibleRealOrders(entries,presentation.compactCompletedEntries(terminals,'all','active','kota')).map(x=>x.id),['ready','done']);
 assert.deepEqual(presentation.compactVisibleRealOrders([...entries,{kind:'fake',order:{...row,id:'fake'}}],entries).map(x=>x.id),['ready']);
});
test('same-scope refresh preserves mounted workspace while making unverified rows noninteractive',()=>{
 const orders=read('src/components/OrdersManagement.tsx'),app=read('src/App.tsx');
 assert.match(app,/<OrdersManagement\s+key=\{orderReadScope \?\? "unverified"\}/);
 assert.match(orders,/if \(loading \|\| orderReadState === "unverified"\)\s*\{\s*if \(!hasVerifiedOrders\) return loadingSkeleton;/);
 assert.match(orders,/hidden=\{showOrderLoading\}/);
 assert.match(orders,/<OrderReadFreshContext.Provider value=\{canUseVerifiedOrders\}/);
 assert.match(orders,/if\(orderReadState==="fresh" && !hasVerifiedOrders\)setHasVerifiedOrders\(true\)/);
});
test('both real pickup card densities block new stale mutations but preserve exact pending recovery',async()=>{
 const result=await build({stdin:{contents:'export {PickupOrderActions} from "./src/components/PickupOrderActions"; export {OrderReadFreshContext} from "./src/services/merchantOrderReadContext";',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',define:{'import.meta.env':JSON.stringify({VITE_PICKUP_ORDERING_ENABLED:'true'})},plugins:[{name:'inert-transport',setup(builder){builder.onResolve({filter:/\/MerchantApi$/},()=>({path:'merchant-api',namespace:'fixture'}));builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const MerchantApi={getPendingPickupCommandPath:order=>order.id==="pending-recovery"?"collect":null,transitionPickupOrder(){throw Error("no command is permitted in SSR")},retryPendingPickupOrder(){throw Error("no command is permitted in SSR")}};',loader:'js'}));}}]});
 const m={exports:{}};new Function('require','module','exports',result.outputFiles[0].text)(createRequire(import.meta.url),m,m.exports);
 const {PickupOrderActions,OrderReadFreshContext}=m.exports;
 const paid={...row,status:'ready',delivery_type:'collection',pickup_status:'ready_for_pickup',payment_status:'paid',revision:3,service_fee:0,items:[{name:'Fixture',quantity:1,unit_price:25,line_total:25}]};
 for(const compact of [true,false]){
  const render=(fresh,data)=>renderToStaticMarkup(React.createElement(OrderReadFreshContext.Provider,{value:fresh},React.createElement(PickupOrderActions,{compact,order:data})));
  assert.match(render(true,paid),/<button type="button" aria-label="Confirm handover"/);
  assert.match(render(false,paid),/<button type="button" disabled="" aria-label="Confirm handover"/);
  assert.match(render(false,paid),/Refresh orders before starting a new action/);
  const recovery=render(false,{...paid,id:'pending-recovery'});
  assert.match(recovery,/Retry handover confirmation/);
  assert.doesNotMatch(recovery,/aria-label="Confirm handover"/);
  assert.doesNotMatch(recovery,/<button[^>]*\sdisabled=""[^>]*>Retry handover confirmation/);
 }
});

test('compact ticket expansion belongs to the board, not a child that remounts on lane changes',()=>{
 const board=read('src/components/OrdersStyleBoard.tsx');
 assert.match(board,/const \[expandedIds,setExpandedIds\]=useState<Set<string>>/);
 assert.match(board,/expanded=\{expandedIds.has\(entry.order.id\)\}/);
 assert.match(board,/onToggleExpanded=\{\(\)=>toggleExpanded\(entry.order.id\)\}/);
 assert.doesNotMatch(board,/const \[expanded,setExpanded\]=useState\(false\)/);
});
test('compact inactive/failed data does not describe empty lanes as confirmed empty',()=>{
 const board=read('src/components/OrdersStyleBoard.tsx');
 assert.match(board,/!ordersVerified\?"Order status unavailable"/);
 assert.match(read('src/components/OrdersFocusedWorkspace.tsx'),/ordersVerified=\{props.canExport===true\}/);
});
