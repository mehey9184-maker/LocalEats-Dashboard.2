// Exact copied PG6 immutable scheduling function; driver compares bytes to source before use.
const DURATION=360000;
// Conservative operations model, NOT a client throttle or a reserved server bucket.
// Signed-in foreground includes active and verified-idle users; enrolled offline do not generate API reads.
// Original client sends priority GET + independently batched remaining menus. Smaller/single
// groups stress partial coalescing/large batch fallback; no prototype route. Each merchant
// shop refresh may replace currentShop and trigger menu ownership recheck plus public menu.
function schedule(sc){
 const {shops,active,idle,menuWidth,phase,wave}=sc,foreground=active+idle;
 const rows=[];
 const add=(kind,t,extra={})=>{if(t<DURATION)rows.push({kind,t,...extra})};
 const repeat=(kind,period,offset,extra={})=>{for(let t=offset;t<DURATION;t+=period)add(kind,t,extra)};
 const offset=(i,n,period)=>phase==='sync'?0:Math.floor(i*period/Math.max(n,1));
 const catalog=(i,t,tag)=>{
   const cycle=tag+'-'+i+'-'+t;
   add('catalog',t,{cycle,tag});
   const ids=Array.from({length:shops},(_,j)=>(i+j)%shops);
   add('priority',t+100,{shop:ids[0],cycle,tag});
   for(let j=1;j<ids.length;j+=menuWidth){
    const group=ids.slice(j,j+menuWidth);
    if(group.length===1)add('priority',t+100+j,{shop:group[0],cycle,tag});
    else add('menu',t+100+j,{ids:group.map(k=>'shop-'+k),cycle,tag});
   }
 };
 const feed=(i,t,tag)=>{add('history',t,{uid:'u-'+i,tag});add('inbox',t+5,{uid:'u-'+i,tag});};
 for(let i=0;i<foreground;i++){
   const period=i<active?30000:120000;
   for(let t=offset(i,i<active?active:foreground,period);t<DURATION;t+=period)feed(i,t,'regular');
   for(let t=offset(i,foreground,60000);t<DURATION;t+=60000)catalog(i,t,'regular');
   // quote-only: one quote/minute for 1 in 3 active people, no mutation, no replay.
   if(i<active && i%3===0)repeat('quote',60000,Math.min(59900,offset(i,active,59000)+500),{uid:'u-'+i,shop:i%shops,tag:'regular'});
 }
 for(let i=0;i<shops;i++){
   const uid='m-'+i,t0=offset(i,shops,15000),t1=offset(i,shops,30000);
   repeat('orders',15000,t0,{uid,tag:'regular'});
   for(let t=t1;t<DURATION;t+=30000){
     add('shop',t,{uid,tag:'regular'});
     add('shop',t+50,{uid,tag:'merchant-menu-owner'});
     add('priority',t+100,{shop:i,tag:'merchant-menu'});
   }
 }
 if(wave){
  const t=130000;
  // Bounded missed push/reconnect wake in same minute while normal traffic continues.
  // Every merchant recovers orders and shop/menu ownership; 25% foreground customers
  // refresh their two independent protected GETs and catalog; every fourth active
  // customer adds an explicit quote. Extra scripted reads are not automatic mutations.
  for(let i=0;i<shops;i++){
    const uid='m-'+i;
    add('orders',t,{uid,tag:'recovery'});add('shop',t+10,{uid,tag:'recovery'});
    add('shop',t+50,{uid,tag:'recovery'});add('priority',t+100,{shop:i,tag:'recovery'});
  }
  for(let i=0;i<Math.ceil(foreground/4);i++){feed(i,t+200,'recovery');catalog(i,t+250,'recovery');}
  for(let i=0;i<active;i+=4)add('quote',t+500,{uid:'u-'+i,shop:i%shops,tag:'recovery'});
 }
 return rows.sort((a,b)=>a.t-b.t);
}

export { schedule, DURATION };
