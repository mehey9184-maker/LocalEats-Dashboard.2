export type MerchantMelody='calm'|'friendly'|'sparkle';
type AudioControl={pause:()=>void};
export function merchantAlertStyle(value:unknown):MerchantMelody{
 return value==='friendly'||value==='sparkle'?value:'calm';
}
export function createMerchantAlertAudio(){
 let active:{scope:string;ids:Set<string>;audio:AudioControl}|null=null;
 const acknowledge=()=>{
  const old=active;active=null;
  if(old){try{old.audio.pause()}catch{/* Audio may already have ended. */}}
 };
 return {
  start(scope:string,ids:Set<string>,play:()=>AudioControl|null){
   acknowledge();const audio=play();if(!audio)return ()=>{};
   const entry={scope,ids:new Set(ids),audio};active=entry;
   return ()=>{if(active===entry)acknowledge()};
  },
  reconcile(scope:string|null,pending:Set<string>,enabled:boolean){
   if(active&&(!enabled||active.scope!==scope||![...active.ids].some(id=>pending.has(id))))acknowledge();
  },
  acknowledge,
 };
}
