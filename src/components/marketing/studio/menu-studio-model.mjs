import {normalizeQrStyle} from '../qrStyles.mjs';
export const MENU_TEMPLATES=[
 {id:'signature',name:'Golden hour',hint:'Warm flowing gold · sculpted photo',accent:'#A63B12',art:'golden'},
 {id:'street',name:'Charcoal flame',hint:'Ember backdrop · dramatic contrast',accent:'#C2410C',art:'street'},
 {id:'fresh',name:'Garden pop',hint:'Lime green · lively layered shapes',accent:'#23583B',art:'fresh'},
 {id:'bistro',name:'Classic restaurant',hint:'Fine borders · dotted prices',accent:'#9A3412',art:''},
 {id:'clean',name:'Ink saver',hint:'Simple and affordable print',accent:'#334155',art:''}
];
export const menuDefaults={template:'bistro',title:'FOOD MENU',tagline:'',accent:'#9A3412',format:'a4',descriptions:true,qr:true,qrStyle:'warm-dots',hero:true,heroItemId:'',includeDetails:false,itemPhotos:false};
export function safeAccent(v){return /^#[0-9a-f]{6}$/i.test(v||'')?v:'#C2410C'}
export function loadDesign(value){let v=value||{};return {template:MENU_TEMPLATES.some(t=>t.id===v.template)?v.template:'bistro',title:typeof v.title==='string'?v.title.slice(0,50):menuDefaults.title,tagline:typeof v.tagline==='string'?v.tagline.slice(0,90):'',accent:v.accent==null?(MENU_TEMPLATES.find(t=>t.id===v.template)?.accent||menuDefaults.accent):safeAccent(v.accent),format:v.format==='a5'?'a5':'a4',descriptions:v.descriptions!==false,qr:v.qr!==false,qrStyle:v.qrStyle==null?menuDefaults.qrStyle:normalizeQrStyle(v.qrStyle),hero:v.hero!==false,heroItemId:typeof v.heroItemId==='string'?v.heroItemId.slice(0,128):'',includeDetails:v.includeDetails===true,itemPhotos:false}}
export function money(price){if(!Number.isFinite(price)||price<0)throw Error('Invalid price');return 'R'+price.toFixed(2)}
export function groupRows(rows){const groups=new Map();for(const r of rows){if(!r||!r.name||!Number.isFinite(r.price)||r.price<0)continue;const category=r.category||'Menu';if(!groups.has(category))groups.set(category,[]);groups.get(category).push(r)}return [...groups].map(([name,items])=>({name,items}))}
export function accentText(hex){const a=safeAccent(hex).slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);const L=.2126*a[0]+.7152*a[1]+.0722*a[2];return (L+.05)/.05>=1.05/(L+.05)?'#000000':'#ffffff'}
export function paginate(groups,measure,firstCapacity,otherCapacity,headingHeight=11){
 const pages=[[]];let used=0,cap=firstCapacity;
 const newPage=()=>{pages.push([]);used=0;cap=otherCapacity};
 for(const group of groups){let header=false;for(const item of group.items){const height=measure(item);if(height+headingHeight>otherCapacity)throw Error('An item is too long for this paper size. Choose A4 or shorten its description.');if(used+height+(header?0:headingHeight)>cap){if(pages.length===1&&!pages[0].length)throw Error("Not enough printable space. Choose A4 or shorten the heading.");newPage();header=false}if(!header){pages.at(-1).push({type:'heading',name:group.name});used+=headingHeight;header=true}pages.at(-1).push({type:'item',item,height});used+=height}}
 return pages.filter(p=>p.length)
}

export function selectHeroItem(rows,id){return rows.find(r=>r.id===id&&r.imageUrl)||rows.find(r=>r.imageUrl)||null}
export function printShopDetails(shop,enabled){
 if(!enabled)return [];
 const result=[];const location=typeof shop?.location==='string'?shop.location.trim().slice(0,100):'';
 const address=typeof shop?.address==='string'?shop.address.trim().slice(0,100):'';
 if(address||location)result.push([address,location&&location!==address?location:''].filter(Boolean).join(' · '));
 const open=String(shop?.opening_time||shop?.operating_hours?.open||'').slice(0,5),close=String(shop?.closing_time||shop?.operating_hours?.close||'').slice(0,5);
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(open)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(close))result.push('Listed hours '+open+'–'+close);
 const phone=typeof shop?.phone==='string'?shop.phone.trim().slice(0,30):'';
 const whatsapp=typeof shop?.whatsapp==='string'?shop.whatsapp.trim().slice(0,30):'';
 if(/^\+?[\d ().-]{7,30}$/.test(whatsapp))result.push('WhatsApp '+whatsapp);
 else if(/^\+?[\d ().-]{7,30}$/.test(phone))result.push('Contact '+phone);
 return result;
}

// Legacy saved preferences cannot re-enable item thumbnails on printable menus.
export function thumbnailRows(){return []}

export function bistroColumns(format,count){return format==='a4'&&count>=18?2:1}
export function bistroLeaderBounds(left,nameWidth,right,priceWidth){const from=left+nameWidth+2,to=right-priceWidth-2;return to-from>=4?{from,to}:null}
export function bistroInk(hex){
 const color=safeAccent(hex),linear=color.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
 return 1.05/(luminance+.05)>=4.5?color:'#27231F';
}

// Spread very short A4 menus with measured space, never enlarge crowded or A5 menus.
export function shortMenuRowPadding(count,capacity,used,a5){
 if(a5||count<1||count>6)return 0;
 return Math.min(14,Math.max(0,(capacity-used-10)/count));
}
