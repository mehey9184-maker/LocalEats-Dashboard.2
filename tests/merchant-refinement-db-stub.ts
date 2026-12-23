// No real database access. Follower metrics use a bounded fictional empty result.
const chain={select:()=>chain,eq:()=>chain,gt:()=>Promise.resolve({count:0,error:null}),order:()=>chain,limit:()=>Promise.resolve({data:[],error:null}),then:(fn:(v:unknown)=>unknown)=>Promise.resolve(fn({count:0,error:null,data:[]}))};
export const supabase={auth:{getSession:async()=>({data:{session:null}})},from:(table:string)=>{if(table==="shop_followers")return chain;throw Error("No database in isolated UI fixture");},removeChannel:()=>{}};
export function getFreshChannel(){throw Error("No realtime connection in isolated UI fixture");}
