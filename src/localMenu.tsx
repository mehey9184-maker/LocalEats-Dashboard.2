import React, {useCallback, useRef, useState} from "react";
import {createRoot} from "react-dom/client";
import {Toaster} from "sonner";
import {MenuManagement} from "./components/MenuManagement";
import {registerVerifiedShopId} from "./utils/verifiedShop";
import {validateMerchantMenu} from "./services/merchantMenuPolicy";
import type {MenuStatus} from "./hooks/useVerifiedMenu";
import type {MenuItem,Shop,User} from "./types";
import "./index.css";

const user:User={id:"local-editor"};
const shops:Shop[]=[{id:"local",name:"Local kitchen",owner_id:user.id}];
const endpoint="/api/local/menu";
const timeout=8000;

function LocalMenu(){
  const [items,setItems]=useState<MenuItem[]>([]);
  const [status,setStatus]=useState<MenuStatus>({loading:true,confirmedAt:null,error:null});
  const pending=useRef<Promise<void>|null>(null);
  const version=useRef(0);
  const refresh=useCallback(()=>{
    if(pending.current)return pending.current;
    const ticket=version.current;
    setStatus(old=>({...old,loading:true}));
    const task=(async()=>{
      try{
        const response=await fetch(endpoint,{cache:"no-store",signal:AbortSignal.timeout(timeout)});
        if(!response.ok)throw Error();
        const rows=validateMerchantMenu((await response.json()).menu_items,"local");
        if(ticket!==version.current)return;
        setItems(rows);
        setStatus({loading:false,error:null,confirmedAt:Date.now()});
      }catch{
        if(ticket===version.current)setStatus(old=>({...old,loading:false,error:"Local menu unavailable."}));
      }
    })().finally(()=>{if(pending.current===task)pending.current=null});
    pending.current=task;
    return task;
  },[]);

  const save:NonNullable<React.ComponentProps<typeof MenuManagement>["saveLocalItem"]>=async(id,value)=>{
    const response=await fetch(endpoint+"/"+encodeURIComponent(id),{
      method:"PUT",headers:{"Content-Type":"application/json","X-Local-Menu":"1"},
      body:JSON.stringify(value),signal:AbortSignal.timeout(timeout)
    }).catch(()=>{throw Error("Save unconfirmed. Retry this draft when the local server is available.")});
    const data=await response.json();
    if(!response.ok){
      if(response.status===409)void refresh();
      throw Error(data.error||"Could not save this item.");
    }
    const [saved]=validateMerchantMenu([data.item],"local");
    if(saved.id!==id||saved.revision!==value.expected_revision+1)throw Error("Save unconfirmed. Try again.");
    version.current++;
    pending.current=null;
    setItems(rows=>[saved,...rows.filter(row=>row.id!==id)]);
    void refresh();
  };

  return <main className="mx-auto max-w-6xl px-4 py-8">
    <header className="mb-6 text-2xl font-black text-primary">LocalEats · Local kitchen</header>
    <MenuManagement shops={shops} user={user} items={items} loading={status.loading}
      menuStatus={status} onRefreshMenu={refresh} saveLocalItem={save}/>
    <Toaster/>
  </main>;
}
if(location.hostname==="127.0.0.1"){
  registerVerifiedShopId(user.id,"local");
  createRoot(document.getElementById("root")!).render(<LocalMenu/>);
}
