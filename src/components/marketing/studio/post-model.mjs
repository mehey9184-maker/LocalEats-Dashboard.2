export function postFields(kind,item,caption,usePhoto){
 const message=String(caption||'').trim();
 if(kind==='Shop update')return {item:null,itemId:'',caption:message,photo:false,ready:!!message};
 const selected=item&&typeof item.name==='string'&&item.name.trim()&&Number.isFinite(item.price)&&item.price>=0?item:null;
 return {item:selected,itemId:selected?.id||'',caption:message||selected?.description||'',photo:!!(usePhoto&&selected?.imageUrl),ready:!!selected};
}
export function upsertDraft(drafts,draft){return [draft,...drafts.filter(d=>d.id!==draft.id)].slice(0,12)}
