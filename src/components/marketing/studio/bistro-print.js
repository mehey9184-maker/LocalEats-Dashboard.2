import {groupRows,paginate,money,printShopDetails,safeAccent,bistroColumns,bistroLeaderBounds,bistroInk,shortMenuRowPadding} from './menu-studio-model.mjs';
import {printableMenuAddress} from '../counterSign';
const ink='#27231F',muted='#625B53';
async function faintPhoto(url){
 if(!url)return null;
 try{const im=new Image();im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';im.src=url;await im.decode();const c=document.createElement('canvas');c.width=c.height=400;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,400,400);ctx.globalAlpha=.09;ctx.filter='grayscale(1)';const s=Math.min(im.naturalWidth,im.naturalHeight);ctx.drawImage(im,(im.naturalWidth-s)/2,(im.naturalHeight-s)/2,s,s,0,0,400,400);return c.toDataURL('image/jpeg',.86)}catch{return null}
}
export async function makeBistroPdf(doc,{shop,rows,design,qr,photo,url}){
 const a5=design.format==='a5',w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),m=a5?12:15,usable=w-2*m,accent=safeAccent(design.accent);
 const headingInk=bistroInk(accent);const cols=bistroColumns(design.format,rows.length),gutter=cols===2?9:0,colWidth=(usable-gutter)/cols;
 const water=design.hero&&photo?await faintPhoto(photo.imageUrl):null;
 const headerWidth=usable-(water?Math.min(43,usable*.32):0),title=String(design.title||'MENU').trim()||'MENU';
 const font=(size,bold=false,color=ink)=>{doc.setFont(bold&&size>=18?'LEOutfit':'LEInter',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color)};
 const nameSize=a5?23:27,bodySize=a5?11.5:12,descSize=10,headingSize=14,line=5,descLine=4.1;
 font(nameSize,true);const names=doc.splitTextToSize(String(shop.name||'Restaurant').slice(0,100),headerWidth);
 font(13,true);const titles=doc.splitTextToSize(title,headerWidth);
 font(10.5);const info=[design.tagline.trim(),...printShopDetails(shop,design.includeDetails)].filter(Boolean).flatMap(v=>doc.splitTextToSize(v,headerWidth));
 const start=m+6+names.length*(nameSize*.39)+titles.length*5+info.length*4.6+8;
 font(10.5,true);
 const fallbackLines=doc.splitTextToSize(printableMenuAddress(url),usable);
 const addressY=h-12-(fallbackLines.length-1)*4.5;
 const footerY=addressY-53,capacity=footerY-start-4;
 const splitItem=item=>{font(bodySize,true);const price=money(item.price),priceWidth=doc.getTextWidth(price);const itemLines=doc.splitTextToSize(item.name,Math.max(20,colWidth-priceWidth-5));font(descSize);const ds=design.descriptions&&item.description?doc.splitTextToSize(item.description,colWidth):[];return {price,priceWidth,itemLines,ds,height:itemLines.length*line+ds.length*descLine+3.8}};
 const groups=groupRows(rows);font(headingSize,true,headingInk);const categoryParts=v=>doc.splitTextToSize(v.toUpperCase(),colWidth);const headingH=Math.max(10,...groups.map(g=>categoryParts(g.name).length*5.5+4));
 const plan=paginate(groups,item=>splitItem(item).height,capacity,capacity,headingH);
 if(cols===1&&plan.length===1){
  const used=plan[0].reduce((sum,r)=>sum+(r.type==='heading'?headingH:r.height),0);
  const extra=shortMenuRowPadding(rows.length,capacity,used,a5);
  for(const row of plan[0])if(row.type==='item')row.height+=extra;
 }
 for(let index=0;index<plan.length;index+=cols){
  if(index)doc.addPage();doc.setFillColor('#fff');doc.rect(0,0,w,h,'F');
  doc.setDrawColor(accent);doc.setLineWidth(.25);doc.rect(8,8,w-16,h-16,'S');
  if(water){const size=Math.min(40,usable*.31);doc.addImage(water,'JPEG',w-m-size,m,size,size,'bistro-watermark','FAST')}
  let yy=m+6;font(nameSize,true);for(const s of names){doc.text(s,m,yy);yy+=nameSize*.39;}
  font(13,true,headingInk);for(const s of titles){doc.text(s,m,yy);yy+=5;}
  font(10.5,false,muted);for(const s of info){doc.text(s,m,yy);yy+=4.6;}
  doc.setDrawColor('#CFC5BA');doc.setLineWidth(.3);doc.line(m,start-3,w-m,start-3);
  for(let col=0;col<cols&&index+col<plan.length;col++){
   let y=start+4;const x=m+col*(colWidth+gutter),right=x+colWidth;
   for(const row of plan[index+col]){
    if(row.type==='heading'){font(headingSize,true,headingInk);const category=doc.splitTextToSize(row.name.toUpperCase(),colWidth);doc.text(category,x,y);y+=headingH;continue;}
    const it=row.item,{price,priceWidth,itemLines,ds}=splitItem(it);
    font(bodySize,true);doc.text(itemLines,x,y);doc.text(price,right,y,{align:'right'});
    const leader=bistroLeaderBounds(x,doc.getTextWidth(itemLines[0]),right,priceWidth);
    if(leader){doc.setDrawColor('#B4A99E');doc.setLineWidth(.28);doc.setLineDashPattern([.35,1.15],0);doc.line(leader.from,y-.5,leader.to,y-.5);doc.setLineDashPattern([],0);}
    if(ds.length){font(descSize,false,muted);doc.text(ds,x,y+itemLines.length*line);}
    y+=row.height;
   }
  }
  doc.setDrawColor('#D3C7BC');doc.setLineWidth(.3);doc.line(m,footerY,w-m,footerY);
  const qrSize=40,fw=design.qr?usable-qrSize-7:usable;let fy=footerY+7;
  font(12,true);const cta=doc.splitTextToSize(design.qr?'Scan to view the menu':'View the menu online',fw);doc.text(cta,m,fy);fy+=cta.length*5+2;
  font(10.5,false,muted);const note=doc.splitTextToSize('Pickup · Pay at the shop (where available).',fw);doc.text(note,m,fy);fy+=note.length*4.4+3;
  font(10,true);doc.text(doc.splitTextToSize('In partnership with LocalEats',fw),m,fy);
  if(design.qr){doc.addImage(qr,'PNG',w-m-qrSize,footerY+3,qrSize,qrSize,undefined,'FAST');doc.link(w-m-qrSize,footerY+3,qrSize,qrSize,{url});}
  font(9,false,muted);doc.text('Or type the address (join lines):',m,addressY-5);
  font(10.5,true);fallbackLines.forEach((part,i)=>doc.text(part,m,addressY+i*4.5));
  doc.link(m,addressY-4,usable,5+(fallbackLines.length-1)*4.5,{url});
 }
 return doc;
}
