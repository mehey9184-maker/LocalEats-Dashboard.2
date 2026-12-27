import React, {useMemo,useState,useEffect,useRef} from 'react';
import {Printer,QrCode,MessageSquare,Megaphone,ChevronRight} from 'lucide-react';
import {MenuStudioV3} from './menu-studio-v3.js';
import {CounterSignStudio} from './CreativeCounterSign.js';
import {FoodPostCard} from './food-post-card.js';
import {normalizeMenu,withSessionPhotos,cleanSessionPhoto} from './normalize.mjs';
import {postFields,upsertDraft,POST_STYLES,postStyleForKind,normalizePostStyle,postCaptionSuggestion,choosePostPhoto,resolvePostPhoto,persistPostPhoto,restorePostPhoto} from './post-model.mjs';
import {createCounterQr,shopMenuUrl,type CounterQrStyle} from '../counterSign';
import {qrStyleDefinition} from '../qrStyles.mjs';
import {money} from './menu-studio-model.mjs';
import type {Shop,MenuItem} from '../../../types';
import './menu-studio-v3.css';
import './counter-sign-studio.css';
import './food-post-card.css';

const tools=[{id:'print',label:'Printable menu',short:'Menu',detail:'Print your menu',Icon:Printer},{id:'qr',label:'Scan-to-menu sign',short:'QR sign',detail:'Invite customers to scan',Icon:QrCode},{id:'posts',label:'Discover posts',short:'Posts',detail:'Draft food and shop updates',Icon:MessageSquare}] as const;
type Tool=typeof tools[number]['id']|'more';
const makeQr=(id:string|number,style:CounterQrStyle='dots')=>createCounterQr(shopMenuUrl(id),qrStyleDefinition(style).withLogo,style);
type Kind='Menu spotlight'|'New dish'|'Shop update';
const kinds:Record<Kind,string>={'Menu spotlight':'Menu item','New dish':'New dish','Shop update':'Shop update'};
type Draft={id:string;kind:Kind;itemId:string;caption:string;photo:boolean;photoRef?:string;style?:string;savedAt:string};
type Row=ReturnType<typeof normalizeMenu>[number];
const pane="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest p-4 sm:p-5";
const field="mt-2 w-full min-h-11 rounded-xl bg-surface-container-low p-3 text-on-surface border border-outline-variant/20";
function loadDrafts(key:string):Draft[]{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter(d=>d&&typeof d.id==='string'&&Object.hasOwn(kinds,d.kind)&&typeof d.itemId==='string'&&typeof d.caption==='string'&&d.caption.length<=280&&typeof d.photo==='boolean'&&typeof d.savedAt==='string').slice(0,12):[]}catch{return[]}}
function PostStudio({shop,rows,photos,actorUid}:{shop:Shop;rows:Row[];photos:Map<string,string>;actorUid:string}){
 const key='localeats-discover-drafts:v1:'+actorUid+':'+shop.id;
 const [kind,setKind]=useState<Kind>('Menu spotlight'),[id,setId]=useState(rows[0]?.id||''),[caption,setCaption]=useState(''),[choice,setChoice]=useState<ReturnType<typeof choosePostPhoto>>(null),[style,setStyle]=useState('photo'),[drafts,setDrafts]=useState(()=>loadDrafts(key)),[edit,setEdit]=useState<string|null>(null),[status,setStatus]=useState('');
 const item=rows.find(r=>r.id===id),upload=item?photos.get(item.id):undefined;
 const selectedPhoto=resolvePostPhoto(item,upload,choice);
 const itemForPost=item&&selectedPhoto?{...item,imageUrl:selectedPhoto.url,sessionPhoto:selectedPhoto.source==='upload'}:item;
 const f=postFields(kind,itemForPost,caption,!!selectedPhoto,style);
 // Only a selected, still-exact source may load in the customer preview.
 const photoSource=f.photo?selectedPhoto?.source||'none':'none';
 function write(next:Draft[]){try{localStorage.setItem(key,JSON.stringify(next));setDrafts(next);return true}catch{setStatus('Could not save on this device. Try again.');return false}}
 function loadDraft(d:Draft,variant=false){setEdit(variant?null:d.id);setKind(d.kind);setId(d.itemId);setCaption(d.caption);setChoice(restorePostPhoto(d,rows.find(r=>r.id===d.itemId)));setStyle(normalizePostStyle(d.style,d.kind));setStatus(variant?'Choose another style, then save a new draft.':'Draft loaded for editing. Not published.');}
 function save(){if(!f.ready)return;const draft={id:edit||crypto.randomUUID(),kind,itemId:f.itemId,caption:f.caption.slice(0,280),...persistPostPhoto(f.photo?selectedPhoto:null),style:f.style,savedAt:new Date().toISOString()};if(write(upsertDraft(drafts,draft))){setEdit(null);setStatus(f.photo&&f.item?.sessionPhoto?'Draft text saved. Temporary photo is not saved or published.':'Draft saved on this device. Not published.');}}
 return <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] gap-4 sm:gap-6">
 <section className={pane+' space-y-5 self-start'}>
 <h3 className="text-lg font-extrabold">Create a post</h3><p className="text-sm text-on-surface-variant">Share a meal or shop update.</p>
 <p role="note" className="rounded-2xl bg-primary/5 border border-primary/20 p-3 text-sm">Draft only · Not published</p>
 <label className="block text-sm font-bold">Post type<select className={field} value={kind} onChange={e=>{const next=e.target.value as Kind;setKind(next);setStyle(normalizePostStyle(undefined,next));setChoice(null);setCaption('')}}>{Object.entries(kinds).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 {kind!=='Shop update'&&<label className="block text-sm font-bold">Menu item<select className={field} value={id} onChange={e=>{setId(e.target.value);setChoice(null)}}><option value="">Choose an item</option>{rows.map(row=><option key={row.id} value={row.id}>{row.name} · {money(row.price)}</option>)}</select></label>}
 <fieldset className="le-post-styles"><legend>Choose a style</legend><div className="le-post-style-grid">{postStyleForKind(kind).map((look:{id:string;label:string;hint:string;swatch:string})=><button key={look.id} type="button" aria-pressed={f.style===look.id} className={'le-post-style le-post-style-'+look.id} onClick={()=>setStyle(look.id)}><span className={'le-post-sample le-post-sample-'+look.id} aria-hidden="true"><i/><b/><i/></span><span className="le-post-style-label">{kind==='Shop update'&&look.id==='price'?'Bold update':look.label}</span><small>{look.hint}</small>{f.style===look.id&&<span className="le-post-style-check" aria-hidden="true">✓</span>}</button>)}</div></fieldset>
 <label className="block text-sm font-bold">{kind==='Shop update'?'Write your shop update':'Caption (optional)'}<textarea className={field+' font-normal resize-y'} rows={4} maxLength={280} value={caption} onChange={e=>setCaption(e.target.value)} placeholder={kind==='Shop update'?'Tell customers what has changed…':'Add a short caption…'}/></label>
 <div className="flex justify-between items-center gap-2 text-xs text-on-surface-variant">{kind!=='Shop update'&&item?<button type="button" className="le-post-text-action" onClick={()=>setCaption(postCaptionSuggestion(item,kind))}>Use menu text</button>:<span/>}<span>{caption.length}/280</span></div>
 {f.item&&f.style!=='text'&&<div><label className="block text-sm font-bold">Post photo<select className={field} value={photoSource} onChange={e=>setChoice(choosePostPhoto(item,upload,e.target.value))}><option value="none">No photo</option>{item?.imageUrl&&<option value="menu">Use this item's menu photo</option>}{upload&&<option value="upload">Use my uploaded photo</option>}</select></label><p className="mt-1.5 text-xs text-on-surface-variant">{upload?'Choose which of your photos to show.':'Optional. Add your own photo above or choose the menu photo.'}</p></div>}
 <button type="button" disabled={!f.ready} onClick={save} className="min-h-12 w-full rounded-2xl bg-primary text-on-primary font-bold disabled:opacity-50">{edit?'Update draft':'Save draft'}</button>
 {status&&<p role="status" className="text-sm">{status}</p>}
 <h4 className="font-extrabold">Your drafts</h4>{!drafts.length&&<p className="text-sm text-on-surface-variant">Saved posts appear here. Nothing is published automatically.</p>}
 {drafts.map(d=><div key={d.id} className="rounded-xl border border-outline-variant/20 p-3 space-y-1"><p className="text-xs font-bold text-primary">Not published · {POST_STYLES.find(s=>s.id===normalizePostStyle(d.style,d.kind))?.label}</p><p className="text-sm break-words">{rows.find(r=>r.id===d.itemId)?.name||d.caption||'Menu item unavailable'}</p><div className="flex flex-wrap gap-x-3 gap-y-0"><button className="min-h-11 underline text-sm" onClick={()=>loadDraft(d)}>Edit</button><button className="min-h-11 text-sm" onClick={()=>loadDraft(d,true)}>Make variation</button><button className="min-h-11 text-sm" onClick={()=>{if(write(drafts.filter(x=>x.id!==d.id))){if(edit===d.id)setEdit(null);setStatus('Draft removed from this device.')}}}>Delete draft</button></div></div>)}
 </section><aside className={pane+' self-start'}><div className="flex justify-between mb-3 gap-2"><strong className="text-sm">Customer post preview</strong><span className="text-xs">Not published</span></div><FoodPostCard shopName={shop.name} item={f.item} caption={caption} kind={kind} usePhoto={f.photo} style={f.style}/><p className="text-xs mt-3 text-on-surface-variant">Preview only. No post or notification is sent.</p></aside>
 </div>;
}
function SessionPhotoPicker({rows,photos,onPhoto,forPost=false}:{rows:Row[];photos:Map<string,string>;onPhoto:(id:string,value:string|null)=>void;forPost?:boolean}){
 const [id,setId]=useState(rows[0]?.id||''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[comparison,setComparison]=useState<{original:string;result:string}|null>(null);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const item=rows.find(row=>row.id===id)||rows[0];const current=item&&photos.get(item.id);
 async function choose(file:File|undefined){if(!file||!item||busy)return;const target=item.id;if(!photos.has(target)&&photos.size>=6){setNotice('Use up to six photos. Remove one to add another.');return}
  setBusy(true);setNotice('Improving your photo…');setComparison(null);
  try{const output=await cleanSessionPhoto(file);if(!alive.current)return;onPhoto(target,output.result);setComparison(output);setNotice(forPost?'Photo ready. Choose Uploaded photo in your post.':'Photo ready. Used in your artwork.');}
  catch(e){if(alive.current)setNotice(e instanceof Error?e.message:'Could not open this photo. Try another.');}finally{if(alive.current)setBusy(false)}
 }
 if(!rows.length)return null;
 return <details className={pane}><summary className="cursor-pointer min-h-11 font-extrabold">Add or improve food photos <span className="text-xs ml-2 font-normal text-on-surface-variant">{photos.size?photos.size+' added':'Optional'}</span></summary>
 <div className="space-y-3"><p className="text-xs text-on-surface-variant">Choose from your phone. Automatically improves light and detail. Your photo stays only in this editing session and exported artwork.</p>
 <label className="block text-sm font-bold">Food item<select className={field} value={item?.id||''} disabled={busy} onChange={e=>{setId(e.target.value);setComparison(null);setNotice('')}}>{rows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
 <label className="block text-sm font-bold">Choose food photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={field+' file:mr-3 file:rounded-lg file:border-0 file:px-3 file:py-2 file:bg-primary/10 file:text-primary'} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void choose(f)}}/></label>
 {current&&<div className="flex items-center gap-3"><img src={current} alt="Current improved food photo" className="size-16 object-cover rounded-xl"/><button type="button" className="text-sm font-semibold min-h-11 underline" disabled={busy} onClick={()=>{onPhoto(item.id,null);setComparison(null);setNotice('Temporary photo removed.');}}>Remove temporary photo</button></div>}
 {comparison&&<details><summary className="text-xs font-semibold min-h-11 cursor-pointer">Compare original and improved</summary><div className="grid grid-cols-2 gap-2">{[['Original',comparison.original],['Improved',comparison.result]].map(([label,url])=><figure key={label}><img src={url} alt={label+' food photo'} className="w-full max-h-44 object-contain rounded-xl"/><figcaption className="text-xs font-semibold mt-1">{label}</figcaption></figure>)}</div></details>}
 {notice&&<p role="status" className="text-sm">{notice}</p>}</div></details>
}
export function ApprovedMarketingStudio({shops,currentShop,menu,actorUid,onMenu,renderMore}:{shops:Shop[];currentShop?:Shop;menu:MenuItem[];actorUid:string;onMenu:()=>void;renderMore:(shop:Shop)=>React.ReactNode}){
 const [selected,setSelected]=useState(String(currentShop?.id??shops[0]?.id)),[tab,setTab]=useState<Tool>('print');
 const shop=shops.find(s=>String(s.id)===selected)||shops[0];
 const originalRows=useMemo(()=>normalizeMenu(shop?.id,menu),[shop?.id,menu]);
 const scope=actorUid+':'+shop?.id;
 const [session,setSession]=useState<{scope:string;photos:Map<string,string>}>({scope,photos:new Map()});
 const photos=useMemo(()=>session.scope===scope?session.photos:new Map<string,string>(),[session,scope]);
 const rows=useMemo(()=>withSessionPhotos(originalRows,photos),[originalRows,photos]);
 const normalizeForPrint=useMemo(()=>()=>rows,[rows]);
 function onPhoto(id:string,value:string|null){setSession(old=>{const next=new Map(old.scope===scope?old.photos:[]);if(value)next.set(id,value);else next.delete(id);return {scope,photos:next}})}
 if(!shop)return <p role="status">Select your verified shop.</p>;
 const scoped=actorUid+':'+shop.id;
 return <div className="space-y-5 min-w-0 pb-12"><header className={pane+' flex flex-wrap items-center justify-between gap-4'}><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Megaphone size={23}/></span><div><h2 className="text-xl font-extrabold">Marketing</h2><p className="text-sm text-on-surface-variant">Print, share and attract customers.</p></div></div>{shops.length>1?<label className="text-sm font-bold">Choose shop<select className="ml-2 min-h-11 rounded-xl p-2 bg-surface-container-low" value={String(shop.id)} onChange={e=>{setSession({scope:'',photos:new Map()});setSelected(e.target.value)}}>{shops.map(s=><option key={s.id} value={String(s.id)}>{s.name}</option>)}</select></label>:<span className="text-sm font-semibold">{shop.name}</span>}</header>
 <nav aria-label="Marketing tools" className="grid grid-cols-3 gap-2">{tools.map(({id,label,short,detail,Icon})=><button key={id} type="button" aria-label={label} aria-pressed={tab===id} onClick={()=>setTab(id)} className={'min-h-[68px] text-center sm:text-left flex flex-col sm:flex-row justify-center sm:justify-start items-center gap-1.5 sm:gap-3 px-1.5 sm:px-4 py-2.5 rounded-2xl border '+(tab===id?'border-primary/40 bg-primary/10':'bg-surface-container-lowest border-outline-variant/20')}><span className={'grid size-8 sm:size-10 place-items-center shrink-0 rounded-xl '+(tab===id?'bg-primary text-on-primary':'bg-surface-container-low text-primary')}><Icon size={19}/></span><span className="min-w-0"><span className="block sm:hidden text-[11px] font-bold leading-tight">{short}</span><span className="hidden sm:block text-sm font-extrabold">{label}</span><span className="hidden sm:block text-xs text-on-surface-variant mt-0.5">{detail}</span></span><ChevronRight className="hidden sm:block ml-auto shrink-0 text-primary" size={16}/></button>)}</nav>
 {tab!=='more'&&<SessionPhotoPicker key={scoped+":photos"} rows={originalRows} photos={photos} onPhoto={onPhoto} forPost={tab==='posts'}/>}
 {tab==='print'?<MenuStudioV3 key={scoped+":menu"} shop={shop} menu={menu} actorUid={actorUid} onMenu={onMenu} normalize={normalizeForPrint} makeQr={makeQr} shopLink={shopMenuUrl}/>:tab==='qr'?<CounterSignStudio key={scoped+":qr"} shopId={shop.id} shopName={shop.name} initialHeadline="Hungry?" items={rows}/>:tab==='posts'?<PostStudio key={scoped+":posts"} shop={shop} rows={originalRows} photos={photos} actorUid={actorUid}/>:renderMore(shop)}
 <button type="button" aria-expanded={tab==='more'} onClick={()=>setTab(tab==='more'?'print':'more')} className={pane+' w-full text-left font-bold text-sm'}>More tools <span className="ml-2 font-medium text-xs text-on-surface-variant">Activity and message drafts</span></button>
 </div>;
}
