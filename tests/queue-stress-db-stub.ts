// Any unexpected database use fails closed in isolated UI testing.
export const supabase={auth:{getSession:async()=>({data:{session:null}})},from:()=>{throw Error("No database in isolated UI fixture");},removeChannel:()=>{}};
export function getFreshChannel(){throw Error("No realtime connection in isolated UI fixture");}
export const isSupabaseMocked = () => true;
