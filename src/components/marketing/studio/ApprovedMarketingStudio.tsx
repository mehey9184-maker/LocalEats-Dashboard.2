import React, {useMemo,useState} from 'react';
import {Printer,QrCode,MessageSquare,Megaphone,ChevronRight} from 'lucide-react';
import {MenuStudioV3} from './menu-studio-v3.js';
import {CounterSignStudio} from './CreativeCounterSign.js';
import {FoodPostCard} from './food-post-card.js';
import {normalizeMenu} from './normalize.mjs';
import {postFields,upsertDraft} from './post-model.mjs';
import {createCounterQr,shopMenuUrl} from '../counterSign';
import type {Shop,MenuItem} from '../../../types';
import './menu-studio-v3.css';
import './counter-sign-studio.css';
import './food-post-card.css';

const tools=[{id:'print',label:'Printable menu',detail:'Food and prices on paper',Icon:Printer},{id:'qr',label:'Scan-to-order sign',detail:'Big QR for the counter',Icon:QrCode},{id:'posts',label:'Discover posts',detail:'Show meals and shop updates',Icon:MessageSquare}] as const;
type Tool=typeof tools[number]['id']|'more';
const makeQr=(id:string|number)=>createCounterQr(shopMenuUrl(id),false,'classic');
type Kind='Menu spotlight'|'New dish'|'Shop update';
const kinds:Record<Kind,string>={'Menu spotlight':'Food spotlight','New dish':'Bold price','Shop update':'Shop update'};
type Draft={id:string;kind:Kind;itemId:string;caption:string;photo:boolean;savedAt:string};
type Row=ReturnType<typeof normalizeMenu>[number];
const pane="rounded-3xl border border-outline-variant/20 bg-surface-container-lowest p-4 sm:p-5";
const field="mt-2 w-full min-h-11 rounded-xl bg-surface-container-low p-3 text-on-surface border border-outline-variant/20";
function loadDrafts(key:string):Draft[]{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter(d=>d&&typeof d.id==='string'&&Object.hasOwn(kinds,d.kind)&&typeof d.itemId==='string'&&typeof d.caption==='string'&&d.caption.length<=280&&typeof d.photo==='boolean'&&typeof d.savedAt==='string').slice(0,12):[]}catch{return[]}}
function PostStudio({shop,rows,actorUid}:{shop:Shop;rows:Row[];actorUid:string}){
 const key='localeats-discover-drafts:v1:'+actorUid+':'+shop.id;
 const [kind,setKind]=useState<Kind>('Menu spotlight'),[id,setId]=useState(rows[0]?.id||''),[caption,setCaption]=useState(''),[photo,setPhoto]=useState(true),[drafts,setDrafts]=useState(()=>loadDrafts(key)),[edit,setEdit]=useState<string|null>(null),[status,setStatus]=useState('');
 const item=rows.find(r=>r.id===id);const f=postFields(kind,item,caption,photo);
 function write(next:Draft[]){try{localStorage.setItem(key,JSON.stringify(next));setDrafts(next);return true}catch{setStatus('Could not save on this device. Try again.');return false}}
 function save(){if(!f.ready)return;const draft={id:edit||crypto.randomUUID(),kind,itemId:f.itemId,caption:f.caption.slice(0,280),photo:f.photo,savedAt:new Date().toISOString()};if(write(upsertDraft(drafts,draft))){setEdit(null);setStatus('Draft saved on this device. Not published.');}}
 return <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] gap-4 sm:gap-6">
 <section className={pane+' space-y-5 self-start'}>
 <h3 className="text-lg font-extrabold">Create a Discover post</h3><p className="text-sm text-on-surface-variant">Show customers a meal or a short shop update. Use your current menu.</p>
 <p role="note" className="rounded-2xl bg-primary/5 border border-primary/20 p-3 text-sm">Draft only. Publishing is not available yet.</p>
 <label className="block text-sm font-bold">Post type<select className={field} value={kind} onChange={e=>setKind(e.target.value as Kind)}>{Object.entries(kinds).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 {kind!=='Shop update'&&<label className="block text-sm font-bold">Spotlight a menu item<select className={field} value={id} onChange={e=>setId(e.target.value)}><option value="">Choose an item</option>{rows.map(row=><option key={row.id} value={row.id}>{row.name} · R{row.price.toFixed(2)}</option>)}</select></label>}
 <label className="block text-sm font-bold">{kind==='Shop update'?'Write your shop update':'Caption (optional)'}<textarea className={field+' font-normal resize-y'} rows={4} maxLength={280} value={caption} onChange={e=>setCaption(e.target.value)} placeholder={kind==='Shop update'?'Tell customers what has changed…':'Something delicious is on the menu today…'}/></label>
 <p className="text-xs text-right text-on-surface-variant">{caption.length}/280</p>
 {f.item&&<label className="flex items-center gap-3 min-h-11 text-sm"><input type="checkbox" checked={!!f.item.imageUrl&&photo} disabled={!f.item.imageUrl} onChange={e=>setPhoto(e.target.checked)}/>Use existing menu photo{!f.item.imageUrl?' (none available)':''}</label>}
 <button type="button" disabled={!f.ready} onClick={save} className="min-h-12 w-full rounded-2xl bg-primary text-on-primary font-bold disabled:opacity-50">{edit?'Update draft':'Save draft'}</button>
 {status&&<p role="status" className="text-sm">{status}</p>}
 <h4 className="font-extrabold">Your drafts</h4>{!drafts.length&&<p className="text-sm text-on-surface-variant">Saved posts appear here. Nothing is published automatically.</p>}
 {drafts.map(d=><div key={d.id} className="rounded-xl border border-outline-variant/20 p-3 space-y-1"><p className="text-xs font-bold text-primary">Not published · {kinds[d.kind]}</p><p className="text-sm break-words">{d.caption||'Menu item post'}</p><div className="flex gap-3"><button className="min-h-11 underline text-sm" onClick={()=>{setEdit(d.id);setKind(d.kind);setId(d.itemId);setCaption(d.caption);setPhoto(d.photo);setStatus('Draft loaded for editing. Not published.')}}>Edit draft</button><button className="min-h-11 text-sm" onClick={()=>{if(write(drafts.filter(x=>x.id!==d.id))){if(edit===d.id)setEdit(null);setStatus('Draft removed from this device.')}}}>Delete draft</button></div></div>)}
 </section><aside className={pane+' self-start'}><div className="flex justify-between mb-3 gap-2"><strong className="text-sm">Customer post preview</strong><span className="text-xs">Not published</span></div><FoodPostCard shopName={shop.name} item={f.item} caption={caption} kind={kind} usePhoto={f.photo}/><p className="text-xs mt-3 text-on-surface-variant">Customer actions are illustrative. No post, reaction or notification is sent.</p></aside>
 </div>;
}
export function ApprovedMarketingStudio({shops,currentShop,menu,actorUid,onMenu,renderMore}:{shops:Shop[];currentShop?:Shop;menu:MenuItem[];actorUid:string;onMenu:()=>void;renderMore:(shop:Shop)=>React.ReactNode}){
 const [selected,setSelected]=useState(String(currentShop?.id??shops[0]?.id)),[tab,setTab]=useState<Tool>('print');
 const shop=shops.find(s=>String(s.id)===selected)||shops[0];
 const rows=useMemo(()=>normalizeMenu(shop?.id,menu),[shop?.id,menu]);
 if(!shop)return <p role="status">Select your verified shop.</p>;
 const scoped=actorUid+':'+shop.id;
 return <div className="space-y-5 min-w-0 pb-12"><header className={pane+' flex flex-wrap items-center justify-between gap-4'}><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Megaphone size={23}/></span><div><h2 className="text-xl font-extrabold">Marketing</h2><p className="text-sm text-on-surface-variant">Help customers find your food and return.</p></div></div>{shops.length>1?<label className="text-sm font-bold">Choose shop<select className="ml-2 min-h-11 rounded-xl p-2 bg-surface-container-low" value={String(shop.id)} onChange={e=>setSelected(e.target.value)}>{shops.map(s=><option key={s.id} value={String(s.id)}>{s.name}</option>)}</select></label>:<span className="text-sm font-semibold">{shop.name}</span>}</header>
 <nav aria-label="Marketing tools" className="grid grid-cols-1 sm:grid-cols-3 gap-2">{tools.map(({id,label,detail,Icon})=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)} className={'min-h-[72px] text-left flex items-center gap-3 px-4 py-3 rounded-2xl border '+(tab===id?'border-primary/40 bg-primary/10':'bg-surface-container-lowest border-outline-variant/20')}><span className={'grid size-10 place-items-center shrink-0 rounded-xl '+(tab===id?'bg-primary text-on-primary':'bg-surface-container-low text-primary')}><Icon size={19}/></span><span className="min-w-0"><span className="block text-sm font-extrabold">{label}</span><span className="block text-xs text-on-surface-variant mt-0.5">{detail}</span></span><ChevronRight className="ml-auto shrink-0 text-primary" size={16}/></button>)}</nav>
 {tab==='print'?<MenuStudioV3 key={scoped} shop={shop} menu={menu} actorUid={actorUid} onMenu={onMenu} normalize={normalizeMenu} makeQr={makeQr} shopLink={shopMenuUrl}/>:tab==='qr'?<CounterSignStudio key={scoped} shopId={shop.id} shopName={shop.name} initialHeadline="Hungry?" items={rows}/>:tab==='posts'?<PostStudio key={scoped} shop={shop} rows={rows} actorUid={actorUid}/>:renderMore(shop)}
 <button type="button" aria-expanded={tab==='more'} onClick={()=>setTab(tab==='more'?'print':'more')} className={pane+' w-full text-left font-bold text-sm'}>More tools <span className="ml-2 font-normal text-xs text-on-surface-variant">Activity, message drafts and older templates</span></button>
 </div>;
}
