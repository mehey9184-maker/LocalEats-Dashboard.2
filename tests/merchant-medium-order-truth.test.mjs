import test from 'node:test';import assert from 'node:assert/strict';
import {merchantHistoryDate,merchantPastDay,merchantDateMatches,confirmedPrintOrder,noticeSummaryState} from '../src/services/merchantOrderPresentation.ts';
test('Johannesburg day boundary and invalid dates',()=>{
 assert.equal(merchantHistoryDate('2026-12-24T22:15:00Z'),'2026-12-25');
 assert.equal(merchantPastDay(1,new Date('2026-12-24T22:15:00Z')),'2026-12-24');
 assert.equal(merchantDateMatches('2026-12-24T22:15:00Z','2026-12-25','2026-12-25'),true);
 assert.equal(merchantDateMatches('bad','2026-12-25','2026-12-25'),false);
});
test('a verified current shop row is required for all print actions',()=>{
 const row={id:'order-a',shop_id:'shop-a',status:'pending'};
 assert.equal(confirmedPrintOrder('fresh',[row],'shop-a','order-a'),row);
 for(const state of ['failed','unverified'])assert.equal(confirmedPrintOrder(state,[row],'shop-a','order-a'),null);
 assert.equal(confirmedPrintOrder('fresh',[row],'shop-b','order-a'),null);
 assert.equal(confirmedPrintOrder('fresh',[row],'shop-a','missing'),null);
});
test('summary empty only if both reads fresh; neither stale nor failure counts as current',()=>{
 assert.deepEqual(noticeSummaryState('fresh','fresh'),{current:true,retry:false});
 assert.deepEqual(noticeSummaryState('failed','fresh'),{current:false,retry:true});
 assert.deepEqual(noticeSummaryState('fresh','unverified'),{current:false,retry:true});
});
