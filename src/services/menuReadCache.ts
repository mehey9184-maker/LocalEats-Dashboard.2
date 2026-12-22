// Small, read-only menu cache. Ownership must be verified before calling read().
type StorageLike=Pick<Storage,"getItem"|"setItem"|"removeItem">;
type Entry<T>={scope:string;time:number;rows:T};
export function createMenuReadCache<T>({ttl=120_000,now=()=>Date.now(),storage,validate}:{
 ttl?:number;now?:()=>number;storage?:StorageLike;validate:(value:unknown,scope:string)=>T
}){
 const key="localeats_scoped_merchant_menu_v1";
 let saved:Entry<T>|null=null;
 let epoch=0;
 const pending=new Map<string,Promise<T>>();
 function fresh(entry:Entry<T>|null,scope:string){
  const age=entry?now()-entry.time:Infinity;
  return entry?.scope===scope&&age>=0&&age<ttl;
 }
 function invalidate(scope?:string){
  epoch++;pending.clear();
  if(!scope||saved?.scope===scope)saved=null;
  try{
   const disk=JSON.parse(storage?.getItem(key)||"null");
   if(!scope||disk?.scope===scope)storage?.removeItem(key);
  }catch{try{storage?.removeItem(key)}catch{}}
 }
 async function read(scope:string,load:()=>Promise<unknown>):Promise<T>{
  if(!scope)throw new Error("Menu ownership is required.");
  if(fresh(saved,scope))return structuredClone(saved!.rows);
  try{
   const disk=JSON.parse(storage?.getItem(key)||"null");
   if(fresh(disk,scope)){
    saved={scope,time:disk.time,rows:validate(disk.rows,scope)};
    return structuredClone(saved.rows);
   }
  }catch{try{storage?.removeItem(key)}catch{}}
  const existing=pending.get(scope);
  if(existing)return structuredClone(await existing);
  const started=epoch;
  const task=(async()=>{
   const rows=validate(await load(),scope);
   if(started!==epoch)throw new Error("Menu changed during refresh. Retry.");
   saved={scope,time:now(),rows:structuredClone(rows)};
   try{
    const raw=JSON.stringify(saved);
    // Never fill a merchant's browser storage with oversized catalog assets.
    if(raw.length<=500_000)storage?.setItem(key,raw);
   }catch{/* storage unavailable: memory cache still works */}
   return rows;
  })();
  pending.set(scope,task);
  try{return structuredClone(await task)}
  finally{if(pending.get(scope)===task)pending.delete(scope)}
 }
 return {read,invalidate};
}
