export const MENU_TEMPLATES=[
 {id:'signature',name:'Golden hour',hint:'Warm flowing gold · sculpted photo',accent:'#A63B12',art:'golden'},
 {id:'street',name:'Charcoal flame',hint:'Ember backdrop · dramatic contrast',accent:'#C2410C',art:'street'},
 {id:'fresh',name:'Garden pop',hint:'Lime green · lively layered shapes',accent:'#23583B',art:'fresh'},
 {id:'clean',name:'Ink saver',hint:'Simple and affordable print',accent:'#334155',art:''}
];
export const menuDefaults={template:'signature',title:'FOOD MENU',tagline:'',accent:'#A63B12',format:'a4',descriptions:true,qr:true,hero:true};
export function safeAccent(v){return /^#[0-9a-f]{6}$/i.test(v||'')?v:'#C2410C'}
export function loadDesign(value){let v=value||{};return {template:MENU_TEMPLATES.some(t=>t.id===v.template)?v.template:'signature',title:typeof v.title==='string'?v.title.slice(0,50):menuDefaults.title,tagline:typeof v.tagline==='string'?v.tagline.slice(0,90):'',accent:safeAccent(v.accent),format:v.format==='a5'?'a5':'a4',descriptions:v.descriptions!==false,qr:v.qr!==false,hero:v.hero!==false}}
export function money(price){if(!Number.isFinite(price)||price<0)throw Error('Invalid price');return 'R'+price.toFixed(2)}
export function groupRows(rows){const groups=new Map();for(const r of rows){if(!r||!r.name||!Number.isFinite(r.price)||r.price<0)continue;const category=r.category||'Menu';if(!groups.has(category))groups.set(category,[]);groups.get(category).push(r)}return [...groups].map(([name,items])=>({name,items}))}
export function accentText(hex){const a=safeAccent(hex).slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);const L=.2126*a[0]+.7152*a[1]+.0722*a[2];return (L+.05)/.05>=1.05/(L+.05)?'#000000':'#ffffff'}
export function paginate(groups,measure,firstCapacity,otherCapacity,headingHeight=11){
 const pages=[[]];let used=0,cap=firstCapacity;
 const newPage=()=>{pages.push([]);used=0;cap=otherCapacity};
 for(const group of groups){let header=false;for(const item of group.items){const height=measure(item);if(height+headingHeight>otherCapacity)throw Error('An item is too long for this paper size. Choose A4 or shorten its description.');if(used+height+(header?0:headingHeight)>cap){if(pages.length===1&&!pages[0].length)throw Error("Not enough printable space. Choose A4 or shorten the heading.");newPage();header=false}if(!header){pages.at(-1).push({type:'heading',name:group.name});used+=headingHeight;header=true}pages.at(-1).push({type:'item',item,height});used+=height}}
 return pages.filter(p=>p.length)
}
