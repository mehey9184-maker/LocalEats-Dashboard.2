export const POST_STYLES=[
 {id:'photo',label:'Food spotlight',hint:'Full photo',swatch:'peach'},
 {id:'price',label:'Bold price',hint:'Strong contrast',swatch:'charcoal'},
 {id:'split',label:'Menu card',hint:'Photo + details',swatch:'cream'},
 {id:'fresh',label:'Fresh & local',hint:'Soft green',swatch:'green'},
 {id:'text',label:'Text first',hint:'No photo needed',swatch:'paper'}
];
export function postStyleForKind(kind){return kind==='Shop update'?POST_STYLES.filter(s=>['price','fresh','text'].includes(s.id)):POST_STYLES;}
export function normalizePostStyle(style,kind){
 const allowed=postStyleForKind(kind);
 return allowed.some(s=>s.id===style)?style:kind==='Shop update'?'text':kind==='New dish'?'price':'photo';
}
export function postCaptionSuggestion(item,kind){
 if(kind==='Shop update'||!item||typeof item.name!=='string'||!item.name.trim()||!Number.isFinite(item.price)||item.price<0)return '';
 return String(item.description||'').trim().slice(0,280)||(item.name.trim()+' · R'+item.price.toFixed(2)).slice(0,280);
}
export function postFields(kind,item,caption,usePhoto,style){
 const message=String(caption||'').trim().slice(0,280),look=normalizePostStyle(style,kind);
 if(kind==='Shop update')return {item:null,itemId:'',caption:message,photo:false,ready:!!message,style:look};
 const selected=item&&typeof item.name==='string'&&item.name.trim()&&Number.isFinite(item.price)&&item.price>=0?item:null;
 return {item:selected,itemId:selected?.id||'',caption:message||String(selected?.description||'').slice(0,280),photo:!!(look!=='text'&&usePhoto&&selected?.imageUrl),ready:!!selected,style:look};
}
export function upsertDraft(drafts,draft){return [draft,...drafts.filter(d=>d.id!==draft.id)].slice(0,12)}

// A photo choice records the exact existing item and source. Never substitute another
// photo when the product, public reference or temporary upload changes.
const menuPhotoRef=value=>typeof value==='string'&&value.length<=2048&&/^(?:https:\/\/|\/(?!\/))/.test(value);
const temporaryPhotoRef=value=>typeof value==='string'&&value.length<=2_000_000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
export function choosePostPhoto(item,uploaded,source){
 if(!item||!item.id)return null;
 const url=source==='menu'&&menuPhotoRef(item.imageUrl)?item.imageUrl:source==='upload'&&temporaryPhotoRef(uploaded)?uploaded:null;
 return url?{itemId:item.id,source,url}:null;
}
export function resolvePostPhoto(item,uploaded,choice){
 if(!choice||choice.itemId!==item?.id)return null;
 const exact=choosePostPhoto(item,uploaded,choice.source);
 return exact&&exact.url===choice.url?exact:null;
}
export function persistPostPhoto(choice){
 return choice?.source==='menu'&&menuPhotoRef(choice.url)?{photo:true,photoRef:choice.url}:{photo:false};
}
export function restorePostPhoto(draft,item){
 if(!draft?.photo||draft.itemId!==item?.id||draft.photoRef!==item?.imageUrl)return null;
 return choosePostPhoto(item,null,'menu');
}
