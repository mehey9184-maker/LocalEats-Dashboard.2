// Process-local, bounded cache of already-authorized, projected aggregate facts.
// No identities, DB rows, credentials or cross-instance freshness promises.
type Period=7|30;
type Entry<T>={value:T;storedAt:number;day:string};
const localDay=(now:number)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
export function createOverviewCache<T>(ttl=30_000,clock=Date.now){
 let owner:string|null=null,epoch=0,lastClock:number|null=null,day="";
 const values=new Map<Period,Entry<T>>(),pending=new Map<Period,Promise<T>>();
 const invalidate=()=>{epoch++;values.clear();pending.clear()};
 const scope=(uid:string,now:number)=>{
  const nextDay=localDay(now);
  if(uid!==owner||nextDay!==day||(lastClock!==null&&now<lastClock)){invalidate();owner=uid;day=nextDay;}
  lastClock=now;
 };
 async function read(uid:string,period:Period,force:boolean,loader:()=>Promise<T>):Promise<T>{
  const now=clock();scope(uid,now);
  const entry=values.get(period);
  if(!force&&entry&&now-entry.storedAt<ttl&&now>=entry.storedAt&&entry.day===day)return entry.value;
  values.delete(period);
  const current=pending.get(period);if(current)return current;
  const generation=epoch,startedDay=day;
  const work=Promise.resolve().then(loader).then(value=>{
    const finished=clock();
    if(epoch===generation&&owner===uid&&localDay(finished)===startedDay&&finished>=now){
      values.set(period,{value,storedAt:finished,day:startedDay});
    }
    return value;
  }).finally(()=>{if(pending.get(period)===work)pending.delete(period)});
  pending.set(period,work);
  return work;
 }
 return {read,invalidate};
}
export const ownerOverviewCache=createOverviewCache<unknown>();
export const invalidateOwnerOverviewCache=()=>ownerOverviewCache.invalidate();
