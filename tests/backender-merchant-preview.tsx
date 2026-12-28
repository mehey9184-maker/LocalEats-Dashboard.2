import React,{useState,useEffect} from "react";
import {createRoot} from "react-dom/client";
import {Toaster} from "sonner";
import {merchantMenuScope} from "../src/services/merchantMenuSnapshot";
import {MenuManagement} from "../src/components/MenuManagement";
import {ConnectivityMonitor} from "../src/components/ConnectivityMonitor";
import {merchantConnectionHealth} from "../src/services/merchantConnectionHealth";
import {buildReceiptDocument} from "../src/utils/receiptDocument";
import {registerVerifiedShopId} from "../src/utils/shopOwnership";
import {sampleMenu} from "./merchant-refinement-api-stub";
import type {Order,Shop,User,MenuItem} from "../src/types";
import "../src/index.css";
const shop={id:1,name:"Example Kota Shop",owner_id:"demo-owner",approval_status:"approved",menu_editing_enabled:true,menu_photos_enabled:false,is_active:true,opening_time:"08:00",closing_time:"19:00",category:"Street Food"} as Shop;
const user={id:"demo-owner",user_metadata:{full_name:"Demo owner"}} as User;
registerVerifiedShopId(user.id,shop.id);
const example={id:"DEMO-1234",customer_name:"Test customer",product_name:"Kota",total_price:25,created_at:"2026-12-24T12:00:00Z"} as Order;
function Fixture(){
 const [mode,setMode]=useState<"connected"|"degraded"|"offline"|"connecting">("connecting");
 const [sampleTime,setSampleTime]=useState(0);
 const [rows,setRows]=useState(()=>sampleMenu.map(row=>({...row})) as MenuItem[]);
 const [scope,setScope]=useState(merchantMenuScope(user.id,shop.id)!);
 const [bulk,setBulk]=useState(false);
 const [width,setWidth]=useState<"58mm"|"80mm">("80mm");
 useEffect(()=>{const refresh=()=>setRows(sampleMenu.map(row=>({...row})) as MenuItem[]);window.addEventListener("merchant-menu-confirmed",refresh);return()=>window.removeEventListener("merchant-menu-confirmed",refresh)},[]);
 const health=merchantConnectionHealth({online:mode!=="offline",shopVerified:mode!=="connecting",shopVerifiedAt:mode!=="connecting"?sampleTime:null,orderReadNeeded:true,orderReadState:mode==="connected"?"fresh":mode==="degraded"?"failed":"unverified",lastSuccessAt:mode==="connected"?sampleTime:null,now:sampleTime});
 const receipt=buildReceiptDocument(bulk?[example,{...example,id:"DEMO-5678"}]:[example],width,true,bulk,()=>[],()=>false);
 return <main className="max-w-5xl mx-auto p-4 space-y-6"><header className="flex justify-between items-center"><h1 className="font-headline text-xl font-bold">Local<span className="text-primary">Eats</span> · Merchant</h1><ConnectivityMonitor healthStatus={health}/></header><p className="text-sm font-bold">Isolated demonstration · fictional shop, no live orders or requests</p><section className="bg-surface-container-lowest p-4 rounded-2xl space-y-3"><h2 className="font-bold">1. Connection truth</h2><p className="text-sm">Simulate device online, verified order, failed API or offline. The status refers to actual read evidence in the logic, never to a synthetic socket.</p><div className="flex flex-wrap gap-2">{(["connecting","connected","degraded","offline"] as const).map((value)=><button key={value} onClick={()=>{setSampleTime(Date.now());setMode(value);}} aria-pressed={value===mode} className="min-h-11 px-3 rounded-full border border-outline-variant capitalize">{value}</button>)}</div></section><section className="bg-surface-container-lowest p-4 rounded-2xl space-y-3"><h2 className="font-bold">2. Shared menu and account scope</h2><p className="text-sm">Edit an example item, save it, or switch to a different shop scope. The menu never displays another shop's rows.</p><button className="min-h-11 px-3 rounded-full border" onClick={()=>setScope(scope===merchantMenuScope(user.id,shop.id)!?"another-shop":merchantMenuScope(user.id,shop.id)!)}>{scope===merchantMenuScope(user.id,shop.id)!?"Simulate scope mismatch":"Restore verified demo scope"}</button><MenuManagement shops={[shop]} user={user} onRetryMenu={()=>setRows(sampleMenu.map(row=>({...row})) as MenuItem[])} menuSnapshot={{scope,state:"ready",items:rows}}/></section><section className="bg-surface-container-lowest p-4 rounded-2xl space-y-3"><h2 className="font-bold">3. Shared receipt renderer</h2><p className="text-sm">Change print width and choose single or batch. Preview is sandboxed; no printer is contacted.</p><button className="min-h-11 px-3 rounded-full border mr-2" onClick={()=>setWidth(width==="80mm"?"58mm":"80mm")}>{width}</button><button className="min-h-11 px-3 rounded-full border" onClick={()=>setBulk(x=>!x)}>{bulk?"Batch receipts":"Single receipt"}</button><iframe title="Fictional receipt" sandbox="" srcDoc={receipt} className="w-full min-h-[520px] border rounded-xl" /></section><Toaster/></main>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
