import test from 'node:test';
import assert from 'node:assert/strict';
import {orderArrival} from '../src/services/orderArrival.ts';
const now=Date.parse('2026-12-23T04:36:00Z');
test('arrival uses South African time and elapsed minutes for active orders',()=>{
 assert.deepEqual(orderArrival('2026-12-23T04:24:00Z','pending',now),{arrival:'06:24',elapsed:'12 min ago'});
 assert.equal(orderArrival('2026-12-23T04:35:59Z','ready',now).elapsed,'Just arrived');
 assert.equal(orderArrival('2026-12-23T02:21:00Z','preparing',now).elapsed,'2h 15m ago');
});
test('completed and cancelled orders retain arrival date without a running clock',()=>{
 for(const status of ['completed','cancelled'])assert.deepEqual(orderArrival('2026-12-22T21:50:00Z',status,now),{arrival:'22 Dec, 23:50',elapsed:null});
});
test('invalid and future dates do not invent a waiting time',()=>{
 for(const value of [undefined,'invalid','2026-12-23T04:40:00Z'])assert.equal(orderArrival(value,'pending',now),null);
});
