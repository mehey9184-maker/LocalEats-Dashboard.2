// Optional appearance choices only. Never reuse a reference image's encoded URL.
export const QR_STYLE_OPTIONS=Object.freeze([
 Object.freeze({value:'dots',label:'High-contrast rounded dots'}),
 Object.freeze({value:'warm-dots',label:'LocalEats warm orange dots'}),
 Object.freeze({value:'minimal',label:'Dark minimal squares + logo'}),
 Object.freeze({value:'classic',label:'Classic squares'})
]);
const styles=Object.freeze({
 dots:Object.freeze({dark:'#0F172A',dotted:true,withLogo:true}),
 'warm-dots':Object.freeze({dark:'#A93600',dotted:true,withLogo:true}),
 minimal:Object.freeze({dark:'#251A15',dotted:false,withLogo:true}),
 classic:Object.freeze({dark:'#0F172A',dotted:false,withLogo:false})
});
export function normalizeQrStyle(value){return typeof value==='string'&&Object.hasOwn(styles,value)?value:'dots'}
export function qrStyleDefinition(value){return styles[normalizeQrStyle(value)]}
export function readyMenuQr(record,url,style,enabled){
 return enabled&&record&&typeof url==='string'&&url!==''&&record.url===url&&record.style===style&&typeof record.image==='string'&&record.image.startsWith('data:image/png;base64,')?record.image:'';
}
