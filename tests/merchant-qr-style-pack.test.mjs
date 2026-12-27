import test from 'node:test';
import assert from 'node:assert/strict';
import {QR_STYLE_OPTIONS, normalizeQrStyle, qrStyleDefinition, readyMenuQr} from '../src/components/marketing/qrStyles.mjs';
import {loadDesign} from '../src/components/marketing/studio/menu-studio-model.mjs';

test('original high-contrast default and classic fallback remain; only approved pack styles are added',()=>{
 assert.deepEqual(QR_STYLE_OPTIONS.map(v=>v.value),['dots','warm-dots','minimal','classic']);
 assert.deepEqual(qrStyleDefinition('dots'),{dark:'#0F172A',dotted:true,withLogo:true});
 assert.deepEqual(qrStyleDefinition('classic'),{dark:'#0F172A',dotted:false,withLogo:false});
 assert.deepEqual(qrStyleDefinition('warm-dots'),{dark:'#A93600',dotted:true,withLogo:true});
 assert.deepEqual(qrStyleDefinition('minimal'),{dark:'#251A15',dotted:false,withLogo:true});
 for(const value of [null,undefined,'large-logo','__proto__','constructor','http://invalid.test'])assert.equal(normalizeQrStyle(value),'dots');
});
test('only supported styles survive stored menu settings',()=>{
 assert.equal(loadDesign(null).qrStyle,'dots');
 assert.equal(loadDesign({qrStyle:'warm-dots'}).qrStyle,'warm-dots');
 assert.equal(loadDesign({qrStyle:'large-logo'}).qrStyle,'dots');
 assert.equal(loadDesign({qrStyle:'minimal',qr:false}).qr,false);
});
test('a code is shown/exportable only for the same selected shop URL and pattern',()=>{
 const a='https://www.localeatssa.co.za/?shopId=fixture-a',b='https://www.localeatssa.co.za/?shopId=fixture-b';
 const current={url:a,style:'warm-dots',image:'data:image/png;base64,fixture'};
 assert.equal(readyMenuQr(current,a,'warm-dots',true),current.image);
 assert.equal(readyMenuQr(current,b,'warm-dots',true),'');
 assert.equal(readyMenuQr(current,a,'dots',true),'');
 assert.equal(readyMenuQr(current,a,'warm-dots',false),'');
 assert.equal(readyMenuQr(null,a,'warm-dots',true),'');
});
