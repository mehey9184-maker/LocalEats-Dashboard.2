import test from 'node:test';
import assert from 'node:assert/strict';
import {QR_STYLE_OPTIONS, normalizeQrStyle, qrStyleDefinition, readyMenuQr, integratedLogoPlan, INTEGRATED_QR_COLORS} from '../src/components/marketing/qrStyles.mjs';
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
 assert.equal(loadDesign(null).qrStyle,'warm-dots');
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

test('integrated logo plan is centered and may occlude only one central alignment pattern',async()=>{
 const {default:QR}=await import('qrcode');
 const short=QR.create('https://www.localeatssa.co.za/?shopId=short',{errorCorrectionLevel:'H'}).modules;
 const uuid=QR.create('https://www.localeatssa.co.za/?shopId=12345678-1234-4abc-8def-123456789abc',{errorCorrectionLevel:'H'}).modules;
 for(const matrix of [short,uuid]){
  const plan=integratedLogoPlan(matrix);assert.ok(plan);assert.equal(plan.row,(matrix.size-plan.outerModules)/2);assert.equal(plan.col,plan.row);assert.equal(plan.outerModules,plan.logoModules+2);assert.ok(plan.logoModules>=9);assert.ok(plan.outerModules<=matrix.size/3+0.01);
 }
 assert.equal(integratedLogoPlan(short).centralAlignmentOccluded,false);assert.equal(integratedLogoPlan(uuid).centralAlignmentOccluded,true);
 const fake={size:49,isReserved:(r,c)=>r===18&&c===18};assert.equal(integratedLogoPlan(fake),null);
 const linear=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};
 for(const hex of Object.values(INTEGRATED_QR_COLORS)){const rgb=hex.slice(1).match(/../g).map(v=>linear(parseInt(v,16)));assert.ok(1.05/(.05+.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])>=4.5,hex)}
});
