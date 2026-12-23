import * as h from 'react/jsx-runtime';
import * as R from 'react';
import {MENU_TEMPLATES,menuDefaults,safeAccent,loadDesign,money,groupRows,accentText,paginate,selectHeroItem,printShopDetails,thumbnailRows,bistroColumns,bistroInk} from './menu-studio-model.mjs';
import {makeBistroPdf} from './bistro-print.js';
const x=h.jsx,y=h.jsxs;
const glyph=(label)=>x('span',{'aria-hidden':true,children:label});
function cleanName(s){return String(s||'').trim().slice(0,100)}
const textColor='#252118', muted='#57534E';
function BistroPaper({shop,design,rows,qr,photo,url}){
 const groups=groupRows(rows),cols=bistroColumns(design.format,rows.length),details=printShopDetails(shop,design.includeDetails);
 return y('article',{className:'le-menu-paper le-menu-bistro le-menu-'+design.format,style:{'--menu-accent':safeAccent(design.accent),'--bistro-ink':bistroInk(design.accent)},'aria-label':'Printable menu preview',children:[
 y('header',{className:'le-bistro-header',children:[design.hero&&photo?x('img',{className:'le-bistro-watermark',src:photo.imageUrl,alt:'','aria-hidden':true,onError:e=>{e.currentTarget.hidden=true}}):null,x('h2',{children:shop.name}),x('h3',{children:design.title.trim()||'MENU'}),design.tagline.trim()?x('p',{children:design.tagline}):null,...details.map((v,i)=>x('p',{children:v},i))]}),
 x('div',{className:'le-bistro-list '+(cols===2?'le-bistro-two':''),children:groups.map(g=>y('section',{children:[x('h3',{children:g.name}),...g.items.map(item=>y('div',{className:'le-bistro-item',children:[y('div',{className:'le-bistro-price-row',children:[x('strong',{children:item.name}),x('span',{className:'le-bistro-leader','aria-hidden':true}),x('b',{children:money(item.price)})]}),design.descriptions&&item.description?x('p',{children:item.description}):null]},item.id))]},g.name))}),
 y('footer',{className:'le-bistro-footer',children:[y('div',{children:[y('strong',{className:'le-menu-partner',children:[x('img',{src:'/icon.svg',alt:'',width:18,height:18}),'In partnership with LocalEats']}),x('p',{children:design.qr?'Scan or visit the link for this shop’s menu.':'Visit this shop’s online menu.'}),x('p',{children:'Find local food. Order ahead. Pick up. Pickup · Pay at the shop (where available).'}),x('b',{children:url.replace(/^https?:\/\//,'')})]}),design.qr&&qr?x('img',{className:'le-menu-qr',src:qr,alt:'Small online-menu QR code',width:72,height:72}):null]})
 ]});
}
function Paper({shop,design,rows,qr,photo,url}) {
 const [failed,setFailed]=R.useState('');
 const groups=groupRows(rows), template=design.template, accent=safeAccent(design.accent),showPhoto=template!=='clean'&&design.hero&&photo&&failed!==photo.imageUrl,feature=rows.length===1&&showPhoto;
 const details=printShopDetails(shop,design.includeDetails);
 const thumbnails=new Set(thumbnailRows(rows,showPhoto?photo.id:'',design.itemPhotos,template).map(r=>r.id));
 return y('article',{className:'le-menu-paper le-menu-'+template+' le-menu-'+design.format+(feature?' le-menu-feature':''),style:{'--menu-accent':accent,'--menu-on-accent':accentText(accent)},'aria-label':'Printable menu preview',children:[
  y('header',{className:'le-menu-paper-head'+(showPhoto?' has-photo':''),children:[
    y('div',{className:'le-menu-head-copy',children:[x('div',{className:'le-menu-kicker',children:shop.name}),x('h2',{children:design.title.trim()||'MENU'}),design.tagline.trim()?x('p',{children:design.tagline}):null,details.length?y('div',{className:'le-menu-shop-details',children:details.map((detail,i)=>x('div',{children:detail},i))}):null,showPhoto?x('div',{className:'le-menu-featured-label',children:'Featured: '+photo.name}):null]}),
    showPhoto?y('div',{className:'le-menu-plate',children:[x('img',{className:'le-menu-hero',src:photo.imageUrl,alt:photo.name,width:340,height:340,onError:()=>setFailed(photo.imageUrl)}),y('div',{className:'le-menu-price-stamp',children:[x('span',{children:'FEATURED PRICE'}),x('strong',{children:'R'+(photo.price%1===0?photo.price:photo.price.toFixed(2))})]})]}):null
  ]}),
  y('div',{className:'le-menu-list',children:groups.length?groups.map(g=>y('section',{className:'le-menu-category',children:[
   x('h3',{children:g.name}),...g.items.map(item=>y('div',{className:'le-menu-item',children:[y('div',{className:'le-menu-name',children:[thumbnails.has(item.id)?x('img',{className:'le-menu-item-thumb',src:item.imageUrl,alt:item.name,loading:'lazy',onError:e=>{e.currentTarget.hidden=true}}):null,y('div',{className:'le-menu-item-copy',children:[x('strong',{children:item.name}),design.descriptions&&item.description?x('span',{children:item.description}):null]})]}),x('b',{className:'le-menu-price',children:money(item.price)})]},item.id))
  ]},g.name)):x('p',{children:'Add an available item in Menu to make a printout.'})}),
  y('footer',{className:'le-menu-paper-footer',children:[y('div',{children:[y('div',{className:'le-menu-partner',children:[x('img',{src:'/icon.svg',alt:'',width:18,height:18}),'In partnership with LocalEats']}),x('strong',{className:'le-menu-scan-cta',children:design.qr?'Scan or visit the link for this shop’s menu.':'Find this shop’s menu on LocalEats.'}),x('p',{children:'Find local food. Order ahead. Pick up. Pickup · Pay at the shop (where available).'}),x('b',{children:url.replace(/^https?:\/\//,'')})]}),design.qr?(qr?x('img',{className:'le-menu-qr',src:qr,alt:'Small online-menu QR code',width:72,height:72}):x('span',{className:'le-menu-qr-loading',role:'status',children:'QR loading'})):null]})
 ]});
}
function Thumb({template,selected,onSelect,photo}){
 return y('button',{type:'button',className:'le-menu-template'+(selected?' is-selected':''),'aria-pressed':selected,onClick:onSelect,children:[
  y('span',{className:'le-menu-mini '+template.id,'aria-hidden':true,children:[x('span',{className:'mini-brand'}),x('span',{className:'mini-title'}),template.art?(photo?x('img',{className:'mini-photo',src:photo.imageUrl,alt:''}):x('span',{className:'mini-art'})):null,x('span',{className:'mini-line'}),x('span',{className:'mini-line small'}),x('span',{className:'mini-line'}),x('span',{className:'mini-footer'})]}),
  y('span',{className:'le-menu-template-label',children:[x('strong',{children:template.name}),x('small',{children:template.hint})]}),
  selected?x('span',{className:'le-menu-selected',children:'✓'}):null
 ]})
}
function Label({label,value,maxLength,onChange,placeholder}){
 return y('label',{className:'le-menu-label',children:[x('span',{children:label}),x('input',{value,maxLength,placeholder,onChange:e=>onChange(e.target.value)})]})
}
function Check({label,checked,onChange,disabled=false}){
 return y('label',{className:'le-menu-check',children:[x('input',{type:'checkbox',checked,onChange:e=>onChange(e.target.checked),disabled}),x('span',{children:label})]})
}
async function photoJPEG(url){
 if(!url)return null;
 try{const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=url;await img.decode();const c=document.createElement('canvas');c.width=c.height=520;const ctx=c.getContext('2d'),size=Math.min(img.width,img.height);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,520,520);ctx.drawImage(img,(img.width-size)/2,(img.height-size)*.25,size,size,0,0,520,520);return c.toDataURL('image/jpeg',.83)}catch{return null}
}
async function rasterArt(path){
 const img=new Image();img.src=path;await img.decode();
 const c=document.createElement('canvas');c.width=1240;c.height=1754;
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,1240,1754);
 return c.toDataURL('image/jpeg',.88)
}
async function circularPhoto(url){
 if(!url)return null;
 try{const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=url;await img.decode();const c=document.createElement('canvas');c.width=c.height=520;const ctx=c.getContext('2d'),size=Math.min(img.width,img.height);ctx.beginPath();ctx.arc(260,260,260,0,Math.PI*2);ctx.clip();ctx.drawImage(img,(img.width-size)/2,(img.height-size)*.23,size,size,0,0,520,520);return c.toDataURL('image/png')}catch{return null}
}
export async function makeStyledPdf({shop,rows,design,qr,photo,url}){
 if(!rows.length)throw Error('Add an available menu item first.');
 if(design.qr&&!qr?.startsWith('data:image/png;base64,'))throw Error('Wait for the QR code.');
 const {jsPDF}=await import('jspdf');
 const doc=new jsPDF({orientation:'portrait',format:design.format,unit:'mm',compress:true});
 for(const filename of ['OutfitBold','InterRegular','InterBold']){const response=await fetch('/marketing-studio/menu-fonts/'+filename+'.ttf');if(!response.ok)throw Error('Print font could not load. Try again.');const data=new Uint8Array(await response.arrayBuffer());let binary='';for(const byte of data)binary+=String.fromCharCode(byte);doc.addFileToVFS(filename+'.ttf',btoa(binary));}
 doc.addFont('OutfitBold.ttf','LEOutfit','bold');doc.addFont('InterRegular.ttf','LEInter','normal');doc.addFont('InterBold.ttf','LEInter','bold');
 if(design.template==='bistro')return makeBistroPdf(doc,{shop,rows,design,qr,photo,url});
 const a5=design.format==='a5',p=doc.internal.pageSize.getWidth(),d=doc.internal.pageSize.getHeight(),margin=a5?12:15,right=p-margin,usable=p-2*margin;
 const t=design.template,accent=safeAccent(design.accent),onAccent=accentText(accent),art=MENU_TEMPLATES.find(x=>x.id===t)?.art||'',dark=t==='street';
 const paper=t==='fresh'?'#F5F9E5':t==='street'?'#FFF0D7':'#FFF9EB';
 const artData=art?await rasterArt('/marketing-studio/menu-art/'+art+'.svg'):null;
 const image=art&&design.hero&&photo?await circularPhoto(photo.imageUrl):null,logo=await photoJPEG('/icon.svg');
 const thumbs=new Map();
 for(const item of thumbnailRows(rows,image?photo.id:'',design.itemPhotos,t)){const thumbnail=await photoJPEG(item.imageUrl);if(thumbnail)thumbs.set(item.id,thumbnail)}
 const feature=!!image&&rows.length===1,photoSize=image?(feature?(a5?52:78):(a5?33:46)):0,footerY=d-(a5?52:56);
 const innerMargin=art?margin+6:margin,innerRight=art?right-6:right,innerWidth=innerRight-innerMargin;
 const setFont=(sz,bold=false,color=textColor)=>{doc.setFont(bold&&sz>=18?'LEOutfit':'LEInter',bold?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(color)};
 const title=design.title.trim()||'MENU',shopName=cleanName(shop.name)||'Restaurant';
 const headFont=a5?27:34,headWidth=usable-(image&&!feature?photoSize+12:0);
 const shopFont=a5?12:16,shopStep=a5?4.5:6;
 const shopLines=(width)=>{setFont(shopFont,true);return doc.splitTextToSize(shopName,width-8)};
 const titleLines=(width,size=headFont)=>{setFont(size,true);return doc.splitTextToSize(art?title.toUpperCase():title,width-4)};
 const detailFont=a5?10:11;setFont(detailFont,true);const firstTag=[design.tagline.trim(),...printShopDetails(shop,design.includeDetails),image?'Featured: '+photo.name:''].filter(Boolean).flatMap(line=>doc.splitTextToSize(line,headWidth-8));
 const titleHeight=(headFont*.37),textHead=margin+12+shopLines(headWidth).length*shopStep+titleLines(headWidth).length*titleHeight+firstTag.length*5+8;
 const firstHead=feature?textHead+photoSize+12:Math.max(textHead,margin+photoSize+13,margin+(art?49:39));
 const otherHead=Math.max(margin+32,margin+13+shopLines(usable).length*shopStep+titleLines(usable,20).length*8);
 const thumbSize=!a5&&rows.length<=5?26:14,thumbIndent=thumbSize+4;
 const measure=(item)=>{const indent=thumbs.has(item.id)?thumbIndent:0;setFont(11,true);const lines=doc.splitTextToSize(item.name,innerWidth-33-indent);setFont(10);const ds=design.descriptions&&item.description?doc.splitTextToSize(item.description,innerWidth-6-indent):[];return Math.max(indent?thumbSize+5:0,lines.length*5+ds.length*4+5)};
 const groups=groupRows(rows),pages=paginate(groups,measure,footerY-firstHead-9,footerY-otherHead-9,11);
 if(!pages.length)throw Error('No printable items.');
 if(!a5&&pages.length===1&&rows.length<=6){
  const used=pages[0].reduce((sum,row)=>sum+(row.type==='heading'?11:row.height),0);
  const pad=Math.min(8,Math.max(0,(footerY-firstHead-18-used)/Math.max(1,rows.length)));
  for(const row of pages[0])if(row.type==='item')row.height+=pad;
 }
 function paintHeader(index){
  const first=index===0,end=first?firstHead:otherHead,width=first?headWidth:usable,sz=first?(art?headFont:(a5?22:28)):20;
  if(artData)doc.addImage(artData,'JPEG',0,0,p,d,'menu-art','FAST');else{doc.setFillColor(accent);doc.rect(margin,margin-3,usable,1.7,'F')}
  let y=margin+3;const sp=shopLines(width);
  if(art){doc.setFillColor('#FFF2D1');doc.roundedRect(margin,y,width-4,sp.length*shopStep+5,3,3,'F');setFont(shopFont,true,'#382217');doc.text(sp,margin+4,y+shopStep);y+=sp.length*shopStep+10}
  else{setFont(shopFont,true,muted);doc.text(sp,margin,y+shopStep);y+=sp.length*shopStep+10}
  const tp=titleLines(width,sz),step=sz*.37;let ink=art?(dark?'#FFF7D9':t==='fresh'?'#173D2C':'#421A0F'):textColor;
  if(art&&dark){doc.setFillColor(t==='street'?'#221715':'#194832');doc.roundedRect(margin-1,y-2,width+1,tp.length*step+6,2,2,'F')}
  setFont(sz,true,art&&dark?'#2D1711':t==='fresh'?'#EFF9B0':'#AA4B1F');if(art)doc.text(tp,margin+1,y+sz*.29+1.3);
  setFont(sz,true,ink);doc.text(tp,margin,y+sz*.29);y+=tp.length*step+4;
  if(first&&firstTag.length){setFont(detailFont,true,art&&dark?'#fff7d9':'#492615');doc.text(firstTag,margin,y+3);y+=firstTag.length*5}
  if(first&&image){
   const cx=feature?p/2:right-photoSize/2-4,cy=feature?end-photoSize/2-7:margin+photoSize/2+5;
   doc.setFillColor(t==='fresh'?'#23583B':t==='street'?'#24120A':'#8C300F');doc.circle(cx+1.6,cy+2,photoSize/2+3,'F');
   doc.setFillColor(t==='fresh'?'#D8EE94':'#F8C97C');doc.circle(cx,cy,photoSize/2+3,'F');
   doc.setFillColor('#FFF2CC');doc.circle(cx,cy,photoSize/2+1.1,'F');doc.addImage(image,'PNG',cx-photoSize/2,cy-photoSize/2,photoSize,photoSize,undefined,'FAST');
   const stampW=a5?29:37,stampH=a5?17:21,sx=Math.min(right-stampW+2,cx+photoSize/2-stampW*.55),sy=cy+photoSize/2-stampH*.7;
   doc.setFillColor('#5F341A');doc.roundedRect(sx+1,sy+1.5,stampW,stampH,3,3,'F');doc.setFillColor('#FFF2D1');doc.roundedRect(sx,sy,stampW,stampH,3,3,'F');setFont(7,true,'#64381A');doc.text('FEATURED PRICE',sx+stampW/2,sy+5,{align:'center'});setFont(a5?17:21,true,'#431D10');doc.text('R'+(photo.price%1===0?photo.price:photo.price.toFixed(2)),sx+stampW/2,sy+stampH-3.5,{align:'center'});
  }
  return end+6;
 }
 function footer(){
  if(art){doc.setFillColor('#342017');doc.roundedRect(margin+1,footerY+3,usable,a5?42:46,4,4,'F');doc.setFillColor('#FFF9EB');doc.roundedRect(margin,footerY+1,usable,a5?42:46,4,4,'F')}
  else{doc.setDrawColor('#ddd7ce');doc.line(margin,footerY+2,right,footerY+2)}
  const fx=margin+(art?4:0),fy=footerY+9;setFont(9,true);if(logo)doc.addImage(logo,'JPEG',fx,fy-4,5,5,undefined,'FAST');doc.text('In partnership with LocalEats',fx+(logo?6.5:0),fy);const fw=design.qr?usable-39:usable-8;setFont(a5?10:12,true,'#39241A');const cta=doc.splitTextToSize(design.qr?'Scan or visit the link for this shop’s menu.':'Find this shop’s menu on LocalEats.',fw);doc.text(cta,fx,fy+7);setFont(a5?8.5:10,false,muted);const role=doc.splitTextToSize('Find local food. Order ahead. Pick up. Pickup · Pay at the shop (where available).',fw);const roleY=fy+7+cta.length*4;doc.text(role,fx,roleY);setFont(a5?8:9,true);const linkY=roleY+role.length*3.5+1;const link=doc.splitTextToSize(url.replace(/^https?:\/\//,''),fw);doc.text(link,fx,linkY);doc.link(fx,linkY-3,fw,link.length*3.5+1,{url});if(design.qr){doc.addImage(qr,'PNG',right-31,footerY+8,28,28,undefined,'FAST');doc.link(right-31,footerY+8,28,28,{url})}
 }
 pages.forEach((page,index)=>{
  if(index)doc.addPage();let yy=paintHeader(index);
  if(art){const height=page.reduce((v,r)=>v+(r.type==='heading'?11:r.height),0)+9;doc.setFillColor('#4B2818');doc.roundedRect(margin+1,yy-6+2,usable,height,4,4,'F');doc.setFillColor(paper);doc.roundedRect(margin,yy-6,usable,height,4,4,'F')}
  for(const row of page){
   if(row.type==='heading'){
    if(art){doc.setFillColor(accent);doc.roundedRect(innerMargin-3,yy-4.5,Math.min(innerWidth,Math.max(40,row.name.length*2.5+12)),7,1.5,1.5,'F');setFont(10,true,onAccent);doc.text(row.name.toUpperCase(),innerMargin,yy)}
    else{setFont(11,true);doc.text(row.name,innerMargin,yy);doc.setDrawColor('#c9c5bc');doc.line(innerMargin,yy+2,innerRight,yy+2)}
    yy+=11;continue;
   }
   const it=row.item,thumb=thumbs.get(it.id),indent=thumb?thumbIndent:0;if(thumb)doc.addImage(thumb,'JPEG',innerMargin,yy-3.5,thumbSize,thumbSize,undefined,'FAST');setFont(11,true);const parts=doc.splitTextToSize(it.name,innerWidth-33-indent);doc.text(parts,innerMargin+indent,yy);
   if(art){doc.setFillColor('#EBDDBE');doc.roundedRect(innerRight-27,yy-4.5,27,7,2,2,'F');setFont(10.5,true,'#39241A')}else setFont(11,true);
   doc.text(money(it.price),innerRight-(art?2:0),yy,{align:'right'});let at=yy+parts.length*5;
   if(design.descriptions&&it.description){setFont(10,false,muted);doc.text(doc.splitTextToSize(it.description,innerWidth-6-indent),innerMargin+indent,at)}
   yy+=row.height;doc.setDrawColor('#DDD3BC');doc.line(innerMargin,yy-6,innerRight,yy-6)
  }
  footer()
 });
 return doc;
}
export function MenuStudioV3({shop,menu,actorUid,onMenu,normalize,makeQr,shopLink}){
 const key=actorUid&&shop?'localeats-menu-studio:v3:'+actorUid+':'+shop.id:'';
 const [design,setDesign]=R.useState(()=>{try{return loadDesign(JSON.parse(localStorage.getItem(key)))}catch{return menuDefaults}});
 const [qr,setQr]=R.useState(''),[qrError,setQrError]=R.useState(false),[retry,setRetry]=R.useState(0),[status,setStatus]=R.useState(''),[busy,setBusy]=R.useState(false),[mobileTab,setMobileTab]=R.useState('edit');
 const rows=R.useMemo(()=>normalize(shop?.id,menu),[shop?.id,menu,normalize]), photo=selectHeroItem(rows,design.heroItemId), url=shop?shopLink(shop.id):'';
 R.useEffect(()=>{let alive=true;setQr('');setQrError(false);if(design.qr&&shop?.id)makeQr(shop.id).then(v=>{if(alive)setQr(v)}).catch(()=>{if(alive)setQrError(true)});return()=>{alive=false}},[shop?.id,design.qr,retry,makeQr]);
 function patch(p){setDesign(old=>{const next=loadDesign({...old,...p});if(key)try{localStorage.setItem(key,JSON.stringify(next))}catch{}return next})}
 async function download(){if(busy||!shop||!rows.length||(design.qr&&!qr))return;setBusy(true);setStatus('Creating printable PDF…');try{const pdf=await makeStyledPdf({shop,rows,design,qr,photo,url});pdf.save(cleanName(shop.name).replace(/[^a-z0-9]/gi,'_')+'_'+design.template+'_'+design.format.toUpperCase()+'.pdf');setStatus('PDF downloaded. Print at actual size and scan the printed QR.')}catch(err){setStatus(err?.message||'Could not create PDF. Try again.')}finally{setBusy(false)}}
 const selected=MENU_TEMPLATES.find(t=>t.id===design.template);
 const colors=[['Local orange','#C2410C'],['Forest','#276749'],['Midnight','#334155'],['Deep red','#9F1239'],['Ink saver','#3F3F46']];
 return y('div',{className:'le-menu-studio',children:[
  y('div',{className:'le-menu-studio-top',children:[y('div',{children:[x('div',{className:'le-menu-overline',children:'MENU STUDIO'}),x('h3',{children:'Design your menu'}),x('p',{children:'Choose a style and print your current menu.'})]}),y('div',{className:'le-menu-sync',children:[glyph('✓'),x('span',{children:rows.length+' available '+(rows.length===1?'item':'items')+' · from Menu'})]})]}),
  y('div',{className:'le-menu-tabs',role:'group','aria-label':'Menu editor mobile view',children:[x('button',{type:'button','aria-pressed':mobileTab==='edit',onClick:()=>setMobileTab('edit'),children:'Edit design'}),x('button',{type:'button','aria-pressed':mobileTab==='preview',onClick:()=>setMobileTab('preview'),children:'Print preview'})]}),
  y('div',{className:'le-menu-split',children:[
   y('aside',{className:'le-menu-controls '+(mobileTab==='edit'?'mobile-visible':''),children:[
    y('section',{className:'le-menu-control-group',children:[y('div',{className:'le-menu-group-title',children:[x('span',{children:'01'}),x('h4',{children:'Choose a style'})]}),x('p',{className:'le-menu-helper',children:'Choose a look.'}),x('div',{className:'le-menu-templates',children:MENU_TEMPLATES.map(t=>x(Thumb,{template:t,photo,selected:t.id===design.template,onSelect:()=>patch({template:t.id,accent:t.accent})},t.id))})]}),
    y('section',{className:'le-menu-control-group',children:[y('div',{className:'le-menu-group-title',children:[x('span',{children:'02'}),x('h4',{children:'Personalise'})]}),x(Label,{label:'Menu title',value:design.title,maxLength:50,onChange:title=>patch({title})}),x(Label,{label:'Short message (optional)',value:design.tagline,maxLength:90,onChange:tagline=>patch({tagline}),placeholder:'A message from your kitchen'}),x('p',{className:'le-menu-small-label',children:'Accent colour'}),y('div',{className:'le-menu-swatches',children:[...colors.map(([name,color])=>x('button',{type:'button','aria-label':name,'aria-pressed':design.accent===color,onClick:()=>patch({accent:color}),className:'le-menu-swatch',style:{'--swatch':color}},color)),x('input',{type:'color','aria-label':'Custom accent colour',value:design.accent,onChange:e=>patch({accent:e.target.value})})]}),x('button',{type:'button',className:'le-menu-link',onClick:onMenu,children:'Edit food & prices in Menu →'}),x(Check,{label:'Show item descriptions',checked:design.descriptions,onChange:descriptions=>patch({descriptions})}),photo&&design.template!=='clean'?x(Check,{label:design.template==='bistro'?'Use faint background photo':'Feature a menu photo',checked:design.hero,onChange:hero=>patch({hero})}):null,photo&&design.hero&&design.template!=='clean'?y('label',{className:'le-menu-label',children:[x('span',{children:design.template==='bistro'?'Background menu item':'Featured menu item'}),x('select',{value:photo.id,onChange:e=>patch({heroItemId:e.target.value}),children:rows.filter(r=>r.imageUrl).map(r=>x('option',{value:r.id,children:r.name},r.id))})]}):null,rows.filter(r=>r.imageUrl).length>1&&design.template!=='clean'&&design.template!=='bistro'?x(Check,{label:'Show available item thumbnails (up to 6)',checked:design.itemPhotos,onChange:itemPhotos=>patch({itemPhotos})}):null,printShopDetails(shop,true).length?x(Check,{label:'Include shop location, listed hours or phone',checked:design.includeDetails,onChange:includeDetails=>patch({includeDetails})}):null]}),
    y('section',{className:'le-menu-control-group',children:[y('div',{className:'le-menu-group-title',children:[x('span',{children:'03'}),x('h4',{children:'Print options'})]}),y('div',{className:'le-menu-sizes',role:'group','aria-label':'Paper size',children:['a4','a5'].map(size=>y('button',{type:'button','aria-pressed':design.format===size,onClick:()=>patch({format:size}),children:[x('strong',{children:size.toUpperCase()}),x('small',{children:size==='a4'?'Standard menu':'Compact menu'})]},size))}),x(Check,{label:'Include small online-menu QR',checked:design.qr,onChange:qr=>patch({qr})}),qrError?y('p',{role:'alert',children:['QR unavailable. ',x('button',{onClick:()=>setRetry(v=>v+1),children:'Retry'})]}):null]}),
    y('div',{className:'le-menu-control-footer',children:[x('p',{className:'le-menu-helper',children:'Only design choices are saved on this device. Update food and prices in Menu.'}),x('button',{type:'button',className:'le-menu-mobile-preview-button',onClick:()=>setMobileTab('preview'),children:'Preview menu →'})]})
   ]}),
   y('section',{className:'le-menu-canvas '+(mobileTab==='preview'?'mobile-visible':''),children:[y('div',{className:'le-menu-canvas-bar',children:[y('div',{children:[x('strong',{children:'Print preview'}),x('span',{children:selected?.name+' · '+design.format.toUpperCase()})]}),x('button',{type:'button',className:'le-menu-preview-export',onClick:download,disabled:busy||!rows.length||(design.qr&&!qr),children:busy?'Creating PDF…':'Download PDF'})]}),status?x('p',{role:'status',className:'le-menu-status',children:status}):null,x(design.template==='bistro'?BistroPaper:Paper,{shop,design,rows,qr,photo,url}),x('p',{className:'le-menu-canvas-note',children:'Download PDF for exact print layout. Long menus continue onto separate pages. Choose Ink saver for lower ink use.'})]})
  ]})
 ]})
}
