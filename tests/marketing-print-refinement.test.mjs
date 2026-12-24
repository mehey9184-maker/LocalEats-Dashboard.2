import test from 'node:test';
import assert from 'node:assert/strict';
import {shortMenuRowPadding} from '../src/components/marketing/studio/menu-studio-model.mjs';
import {enhancePixels} from '../src/components/marketing/studio/normalize.mjs';
test('short A4 menus expand modestly without exceeding printable capacity',()=>{
 assert.equal(shortMenuRowPadding(4,160,80,false),14);
 assert.equal(shortMenuRowPadding(4,100,94,false),0);
 assert.equal(shortMenuRowPadding(4,160,80,true),0);
 assert.equal(shortMenuRowPadding(18,200,100,false),0);
});
test('colour correction preserves channel differences instead of clipping vivid food highlights',()=>{
 const src=new Uint8ClampedArray([247,90,40,255,12,20,10,255,15,24,12,255,20,30,12,255]);
 const out=enhancePixels(src,2,2);
 assert.ok(out[0]<255);
 assert.ok(Math.abs((out[0]-out[1])-(src[0]-src[1]))<=1);
 assert.ok(Math.abs((out[1]-out[2])-(src[1]-src[2]))<=1);
});
