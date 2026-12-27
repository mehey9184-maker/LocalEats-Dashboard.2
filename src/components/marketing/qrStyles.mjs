// Optional appearance choices only. Never reuse a reference image's encoded URL.
export const QR_STYLE_OPTIONS=Object.freeze([
 Object.freeze({value:'dots',label:'High-contrast rounded dots'}),
 Object.freeze({value:'warm-dots',label:'LocalEats integrated orange dots'}),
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

// Match the founder-selected 01-integrated artwork. The surrounding quiet zone
// is independent of this palette and remains four completely white modules.
export const INTEGRATED_QR_COLORS=Object.freeze({inner:'#C83D00',middle:'#A93600',outer:'#71300F',finder:'#A93600'});
// High correction remains H. A centred large tile can obscure ONLY the single
// central 5x5 alignment pattern, if present. All other function modules remain
// untouched. Use the conservative smaller placement for any unusual matrix
// that would intersect other function modules; never cover a finder or timing.
export function integratedLogoPlan(matrix){
 const n=matrix.size,logoModules=n>=45?13:9,outerModules=logoModules+2,row=(n-outerModules)/2,col=row;
 if(!Number.isInteger(row)||row<0||outerModules>n/3+0.01)return null;
 const center=(n-5)/2;
 let reserved=0;
 for(let r=row;r<row+outerModules;r++)for(let c=col;c<col+outerModules;c++)if(matrix.isReserved(r,c)){
  if(r<center||r>=center+5||c<center||c>=center+5)return null;
  reserved++;
 }
 if(reserved!==0&&reserved!==25)return null;
 return {row,col,logoModules,outerModules,centralAlignmentOccluded:reserved===25};
}
