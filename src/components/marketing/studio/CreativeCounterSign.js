import * as h from 'react/jsx-runtime';
import * as R from 'react';
import QR from 'qrcode';
import {createCounterQr,shopMenuUrl,printableMenuAddress} from '../counterSign';
import {QR_STYLE_OPTIONS,qrStyleDefinition} from '../qrStyles.mjs';
import {isSessionPhoto} from './normalize.mjs';
const x=h.jsx,y=h.jsxs, W=1200,H=1697;
const themes=[
 {id:'street',name:'Charcoal flame',hint:'Bold street-food energy',bg:'#211a19',ink:'#fff4e3',accent:'#ff9d46',panel:'#fff8e7'},
 {id:'golden',name:'Golden hour',hint:'Warm, welcoming restaurant',bg:'#f9dba1',ink:'#321c13',accent:'#a83f18',panel:'#fff9ea'},
 {id:'fresh',name:'Garden pop',hint:'Bright, fresh and expressive',bg:'#def29a',ink:'#143d2a',accent:'#22583b',panel:'#fcfff0'},
 {id:'clean',name:'Ink saver',hint:'Simple everyday print',bg:'#ffffff',ink:'#212121',accent:'#a63b12',panel:'#fff'}
];
const invites=['Hungry?','Your next bite starts here.','Local flavour.','Scan the menu.'];
const money=p=>Number.isInteger(p)?'R'+p:'R'+p.toFixed(2);
const localImage=s=>typeof s==='string'&&(/^(?:https:\/\/|\/(?!\/))/.test(s)||isSessionPhoto(s));
function link(id){return shopMenuUrl(id)}
let fontPromise;
function loadFonts(){return fontPromise??=(async()=>{const files=[['SignOutfit','OutfitBold.ttf','700'],['SignInter','InterRegular.ttf','400'],['SignInter','InterBold.ttf','700']];for(const [name,file,weight] of files){let f=new FontFace(name,'url(/marketing-studio/menu-fonts/'+file+')',{weight});await f.load();document.fonts.add(f)}})().catch(()=>{})}
async function pic(url){const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';im.src=url;await im.decode();return im}
function fill(c,color,x,y,w,h,r=0){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
function path(c,color,points){c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const pt of points.slice(1))c.lineTo(...pt);c.closePath();c.fill()}
function txt(c,s,x,y,size,color,weight=700,align='left',font='SignOutfit'){c.font=weight+' '+size+'px '+font+', sans-serif';c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';c.fillText(s,x,y)}
function lines(c,text,max,size,weight=700,font='SignOutfit'){c.font=weight+' '+size+'px '+font+', sans-serif';const out=[];let line='';for(const word of text.split(/\s+/)){if(c.measureText((line?line+' ':'')+word).width>max&&line){out.push(line);line=word}else line+=(line?' ':'')+word}if(line)out.push(line);return out}
function label(c,text,x,y,width,size,color,maxLines=2,weight=700,align='left',font='SignOutfit'){let arr=lines(c,text,width,size,weight,font);while(arr.length>maxLines&&size>18){size-=2;arr=lines(c,text,width,size,weight,font)};for(let i=0;i<arr.length;i++)txt(c,arr[i],x,y+i*size*1.08,size,color,weight,align,font);return arr.length*size*1.08}
function crop(c,img,x,y,w,h,r=50){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();let scale=Math.max(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;c.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);c.restore()}
function circle(c,color,x,y,r){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
async function qrCanvas(url,style='dots'){const canvas=document.createElement('canvas'),modules=QR.create(url,{errorCorrectionLevel:'H'}).modules.size,scale=Math.max(4,Math.floor(460/(modules+8)));const im=await pic(await createCounterQr(url,qrStyleDefinition(style).withLogo,style));canvas.width=canvas.height=(modules+8)*scale;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(im,0,0,canvas.width,canvas.height);return canvas}
export async function renderSign({shopName,id,headline,theme,item,showPhoto,qrStyle='dots'}){
 await loadFonts();let style=themes.find(v=>v.id===theme)||themes[0],url=link(id),qr=await qrCanvas(url,qrStyle),canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable');
 const im=showPhoto&&localImage(item?.imageUrl)?await pic(item.imageUrl).catch(()=>null):null;
 const title=String(shopName||'').trim();if(!title)throw Error('Shop name missing');
 // Each layout uses a separate composition. Only honest shop photos appear.
 fill(c,style.bg,0,0,W,H);
 if(style.id==='street'){
   const g=c.createRadialGradient(925,390,20,830,450,910);g.addColorStop(0,'#ba5329');g.addColorStop(.43,'#4d271f');g.addColorStop(1,'#171719');fill(c,g,0,0,W,H);
   path(c,'#e66b2a',[[0,870],[1200,340],[1200,570],[0,1050]]);path(c,'#9b321c',[[0,1010],[1200,505],[1200,550],[0,1055]]);
   c.strokeStyle='#ffe0a42a';c.lineWidth=4;for(let i=0;i<4;i++){c.beginPath();c.arc(1250,112,360+i*50,0,Math.PI*2);c.stroke()}
   label(c,title,82,105,1036,47,'#ffd39a',2);
   label(c,headline==='Scan the menu.'?'Hungry?':headline,82,270,1036,106,'#fff3e2',2);
   if(im){c.save();c.shadowColor='#070303a0';c.shadowBlur=42;c.shadowOffsetY=28;fill(c,'#fff0ce',218,448,900,495,116);c.restore();crop(c,im,232,462,872,467,104);fill(c,'#231a17',70,730,260,145,39);txt(c,money(item.price),200,826,80,'#ffbd66',700,'center')}
   else {circle(c,'#fd82342b',865,625,290);circle(c,'#ffaf4655',865,625,238);label(c,'LOCAL FOOD',84,600,1060,116,'#ffe6c5',2);label(c,'MADE FOR YOUR NEXT BITE',84,755,1010,40,'#ffb365',1)}
 }else if(style.id==='golden'){
   const g=c.createLinearGradient(0,0,1200,980);g.addColorStop(0,'#fff6de');g.addColorStop(.55,'#ffd794');g.addColorStop(1,'#ed9a4a');fill(c,g,0,0,W,H);
   path(c,'#fff1d9',[[0,0],[800,0],[0,900]]);circle(c,'#c96128',1120,510,410);circle(c,'#f6cb80',1120,510,350);
   label(c,title,80,104,1040,46,'#713719',2);
   label(c,headline==='Scan the menu.'?'Your next bite.':headline,80,255,1040,106,'#361d12',2);
   if(im){c.save();c.shadowColor='#7d41166b';c.shadowBlur=38;c.shadowOffsetY=28;fill(c,'#fff4db',82,445,1036,475,68);c.restore();crop(c,im,94,457,1012,451,57);fill(c,'#833914',830,765,242,120,30);txt(c,money(item.price),951,848,67,'#fff4df',700,'center')}
   else {c.save();c.translate(605,650);c.rotate(-0.11);fill(c,'#fef8e8',-375,-169,750,338,44);c.restore();label(c,'GOOD FOOD.',600,665,890,98,'#673414',2,700,'center');txt(c,'See what’s on the menu',600,780,42,'#713719',400,'center','SignInter')}
 }else if(style.id==='fresh'){
   const g=c.createLinearGradient(0,0,1200,1000);g.addColorStop(0,'#eff9b3');g.addColorStop(1,'#88c67c');fill(c,g,0,0,W,H);
   path(c,'#224f37',[[0,0],[190,0],[0,620]]);circle(c,'#caff90',1090,620,440);c.strokeStyle='#27563b45';c.lineWidth=5;for(let k=0;k<5;k++){c.beginPath();c.arc(1170,640,260+k*54,0,Math.PI*2);c.stroke()}
   label(c,title,190,108,932,44,'#214c34',2);
   label(c,headline==='Scan the menu.'?'Local flavour.':headline,190,265,934,97,'#173c27',2);
   if(im){c.save();c.shadowColor='#2e593b70';c.shadowBlur=30;c.shadowOffsetY=24;fill(c,'#1d583b',70,449,858,499,172);c.restore();crop(c,im,84,463,830,471,162);fill(c,'#153b2a',845,754,280,140,55);txt(c,money(item.price),985,847,71,'#f9ffdd',700,'center')}
   else {circle(c,'#fffbc6',640,652,235);c.strokeStyle='#2f7145';c.lineWidth=7;c.beginPath();c.arc(640,652,190,0,Math.PI*2);c.stroke();label(c,'FIND YOUR FAVOURITE',600,570,700,78,'#19422e',3,700,'center')}
 }else {
   label(c,title,600,146,1020,52,'#222',2,700,'center');
   label(c,headline==='Scan the menu.'?'Scan the menu':headline,600,345,1020,100,'#202020',2,700,'center');
   txt(c,'Browse today’s menu',600,575,46,'#3c3c3c',400,'center','SignInter');
   c.strokeStyle='#bbb';c.lineWidth=4;c.beginPath();c.moveTo(80,845);c.lineTo(1120,845);c.stroke()
 }
 if(im){fill(c,style.panel,78,906,1044,62,18);label(c,item.name,100,948,1000,34,'#27201b',1)}
 // Branded centre mark inside a high-correction code; quiet zone stays white.
 c.save();if(style.id!=='clean'){c.shadowColor='#00000035';c.shadowBlur=32;c.shadowOffsetY=13}fill(c,style.panel,64,984,1072,540,52);c.restore();
 if(style.id==='clean'){c.strokeStyle='#bbb';c.lineWidth=4;c.beginPath();c.roundRect(64,984,1072,540,52);c.stroke()}
 fill(c,'#fff',88,1005,520,490,25);c.imageSmoothingEnabled=false;c.drawImage(qr,88+Math.floor((520-qr.width)/2),1005+Math.floor((490-qr.height)/2));c.imageSmoothingEnabled=true;
 label(c,'SCAN TO VIEW',644,1112,444,53,'#24201a',2);
 label(c,'THE MENU',644,1170,444,53,'#24201a',1);
 label(c,'Open your camera. Point at the code and tap the link.',644,1252,430,33,'#413831',4,600,'left','SignInter');
 label(c,'Pickup · Pay at the shop.',644,1410,430,30,'#20201b',2);
 label(c,'Ordering depends on availability.',644,1490,430,24,'#554940',2,400,'left','SignInter');
 const foot=style.id==='street'?'#fff3e2':style.ink;
 // Full width, high contrast fallback; no squeezed address beside the QR.
 fill(c,'#fff',64,1510,1072,140,20);txt(c,'Or type the address (join lines):',600,1537,25,'#554940',400,'center','SignInter');
 const fallback=printableMenuAddress(url);c.font='700 29px SignInter, sans-serif';
 const parts=[];let part='';for(const ch of fallback){if(part&&c.measureText(part+ch).width>1010){parts.push(part);part=''}part+=ch}if(part)parts.push(part);
 if(parts.length>3)throw Error('Shop address is too long for this sign. Use the printable menu instead.');
 parts.forEach((line,i)=>txt(c,line,600,1570+i*32,29,'#24201a',700,'center','SignInter'));
 txt(c,'In partnership with LocalEats',600,1680,25,foot,700,'center','SignInter');

 return {canvas,qr,url,qrStyle,imageShown:!!im,artwork:canvas.toDataURL('image/png'),code:qr.toDataURL('image/png')};
}
export function CounterSignStudio({shopId,shopName,initialHeadline,items=[]}){
 const [qrStyle,setQrStyle]=R.useState('warm-dots'),[theme,setTheme]=R.useState('street'),[headline,setHeadline]=R.useState(invites.includes(initialHeadline)?initialHeadline:invites[0]),[showPhoto,setPhoto]=R.useState(true),[selectedItem,setSelectedItem]=R.useState(''),[exporting,setExporting]=R.useState(false),[rendered,setReady]=R.useState(null),[status,setStatus]=R.useState(''),[attempt,retry]=R.useState(0);
 const eligible=items.filter(v=>localImage(v.imageUrl)&&Number.isFinite(v.price)&&v.price>=0);
 const item=eligible.find(v=>v.id===selectedItem)||eligible[0];
 let url='';try{url=link(shopId)}catch{}
 const ready=rendered?.url===url&&rendered.qrStyle===qrStyle?rendered:null;
 R.useEffect(()=>{let live=true;setReady(null);setStatus('');renderSign({shopName,id:shopId,headline,theme,item,showPhoto:showPhoto&&theme!=='clean',qrStyle}).then(out=>{if(live)setReady(out)}).catch(error=>{if(live)setStatus(error?.message==='Shop address is too long for this sign. Use the printable menu instead.'?error.message:'Could not generate artwork. Please retry.')});return()=>{live=false}},[shopId,shopName,theme,headline,showPhoto,qrStyle,item?.imageUrl,item?.price,item?.name,attempt]);
 async function exportPdf(format){if(!ready||exporting)return;setExporting(true);try{const {jsPDF:PDF}=await import('jspdf');const pdf=new PDF({orientation:'portrait',unit:'mm',format,compress:true}),w=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight();pdf.addImage(ready.artwork,'PNG',0,0,w,height,undefined,'FAST');pdf.link(88*w/W,1005*height/H,520*w/W,490*height/H,{url:ready.url});pdf.link(64*w/W,1510*height/H,1072*w/W,140*height/H,{url:ready.url});pdf.save('LocalEats_Counter_'+format.toUpperCase()+'.pdf');setStatus('Downloaded. Print at actual size and test with your phone.')}catch{setStatus('Export failed. Please try again.')}finally{setExporting(false)}}
 const control='min-h-[44px] rounded-xl px-4 py-3 text-sm font-bold border border-outline-variant/20 text-center';
 return y('div',{className:'le-sign-studio grid grid-cols-1 lg:grid-cols-12 gap-6',children:[
 y('section',{className:'lg:col-span-5 min-w-0 rounded-3xl bg-surface-container-lowest border border-outline-variant/15 p-5 sm:p-6 space-y-5',children:[
 x('h3',{className:'font-extrabold text-lg',children:'Create your counter sign'}),x('p',{className:'text-sm text-on-surface-variant',children:'Choose a style, then print your sign.'}),
 y('fieldset',{children:[x('legend',{className:'font-extrabold text-sm mb-2',children:'01 · Choose a style'}),x('div',{className:'le-sign-choices',children:themes.map(t=>y('button',{type:'button','aria-pressed':theme===t.id,onClick:()=>setTheme(t.id),className:'le-sign-style '+(theme===t.id?'active':''),children:[x('span',{className:'le-sign-swatch',style:{background:'linear-gradient(135deg,'+t.bg+' 55%,'+t.accent+' 55%)'}}),y('span',{children:[x('strong',{children:t.name}),x('small',{children:t.hint})]}),theme===t.id&&x('span',{'aria-hidden':true,children:'✓'})]},t.id))})]}),
 y('label',{className:'block text-sm font-bold',children:['02 · Short invitation',x('select',{value:headline,onChange:e=>setHeadline(e.target.value),className:'mt-2 w-full rounded-xl p-3 bg-surface-container-high text-on-surface',children:invites.map(v=>x('option',{children:v},v))})]}),
 item&&theme!=='clean'&&y('label',{className:'flex items-center gap-3 min-h-[44px] text-sm font-bold',children:[x('input',{type:'checkbox',checked:showPhoto,onChange:e=>setPhoto(e.target.checked)}),'Feature a menu photo and price']}),
 item&&showPhoto&&theme!=='clean'&&y('label',{className:'block text-sm font-bold',children:['Choose featured menu item',x('select',{value:item.id,onChange:e=>setSelectedItem(e.target.value),className:'mt-2 w-full min-h-11 rounded-xl p-3 bg-surface-container-high text-on-surface',children:eligible.map(v=>x('option',{value:v.id,children:v.name},v.id))})]}),
 y('div',{className:'rounded-2xl bg-surface-container-low p-4 space-y-2',children:[x('p',{className:'font-bold text-sm',children:'LocalEats branded QR'}),y('label',{className:'block text-xs font-semibold',children:['QR style',x('select',{value:qrStyle,disabled:exporting,onChange:e=>setQrStyle(e.target.value),className:'mt-1 w-full min-h-11 rounded-xl p-2 bg-surface-container-high text-on-surface',children:QR_STYLE_OPTIONS.map(option=>x('option',{value:option.value,children:option.label},option.value))})]}),
 x('p',{className:'text-xs text-on-surface-variant',children:'Opens your shop menu. For difficult print scans, try Classic squares. Pickup depends on location and availability.'}),x('p',{className:'text-xs break-all select-all',children:url}),
 x('button',{type:'button',className:'min-h-[44px] text-primary font-bold text-sm',onClick:async()=>{try{await navigator.clipboard.writeText(url);setStatus('Shop link copied.')}catch{setStatus('Select the link above to copy it.')}},children:'Copy shop link'})]}),
 x('div',{className:'grid grid-cols-2 gap-3',children:['a4','a5'].map(f=>x('button',{type:'button',disabled:!ready||exporting,onClick:()=>exportPdf(f),className:'min-h-[48px] rounded-2xl bg-primary text-on-primary font-bold text-sm disabled:opacity-50',children:exporting?'Creating PDF…':f.toUpperCase()+' PDF'},f))}),
 ready&&y('div',{className:'grid grid-cols-1 gap-2',children:[x('a',{href:ready.artwork,download:'LocalEats-counter-sign.png',className:control,children:'Download print artwork PNG'}),x('a',{href:ready.code,download:'LocalEats-shop-QR.png',className:control,children:'Download QR only'})]}),
 status&&y('div',{role:'status',className:'text-sm text-on-surface-variant',children:[status,!ready&&x('button',{type:'button',onClick:()=>retry(v=>v+1),className:'text-primary font-bold ml-2',children:'Retry'})]}),
 x('p',{className:'text-xs text-on-surface-variant',children:'Print at 100% size, test the code on a phone and avoid glare or folds. Artwork never enables live ordering.'})
 ]}),
 y('section',{className:'lg:col-span-7 min-w-0',children:[y('div',{className:'le-sign-top',children:[x('strong',{children:'Print preview'}),x('span',{children:themes.find(t=>t.id===theme)?.name+' · A4 / A5'})]}),ready?x('img',{className:'le-sign-art',src:ready.artwork,alt:shopName+'. '+headline+' Scan the menu. '+(ready.imageShown?item.name+' '+money(item.price)+'. ':'')+'Pay at shop where available. In partnership with LocalEats. '+ready.url,'data-testid':'counter-sign-preview'}):x('p',{role:'status',className:'rounded-3xl bg-white p-10 text-center text-sm',children:status||'Preparing your print artwork…'}),x('p',{className:'text-xs text-on-surface-variant text-center mt-3',children:'Complete artwork as it will print. No mockup or stretched QR.'})]})
 ]});
}
