import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {Toaster} from "sonner";
import {LayoutDashboard,UtensilsCrossed,ReceiptText,Bike,Megaphone,CreditCard,Settings} from "lucide-react";
import {MerchantMobileNavigation,type MerchantNavItem} from "../src/components/MerchantMobileNavigation";
import {PaymentHistory} from "../src/components/PaymentHistory";
import {SimpleOpeningHours} from "../src/components/SimpleOpeningHours";
import {DashboardOverview} from "../src/components/DashboardOverview";
import {OrdersManagement} from "../src/components/OrdersManagement";
import {merchantMenuScope} from "../src/services/merchantMenuSnapshot";
import {MenuManagement} from "../src/components/MenuManagement";
import {LocalEatsLogo} from "../src/components/LocalEatsLogo";
import {registerVerifiedShopId} from "../src/utils/shopOwnership";
import {sampleMenu} from "./merchant-refinement-api-stub";
import type {Order,Shop,User,MenuItem} from "../src/types";
import "../src/index.css";
const shop={id:1,name:"My-Kota · demo",owner_id:"demo-owner",approval_status:"approved",menu_editing_enabled:true,menu_photos_enabled:false,is_active:true,opening_time:"08:00",closing_time:"19:00",location:"Ivory Park",category:"Street Food",created_at:"2026-12-22T12:00:00Z"} as Shop;
const user={id:"demo-owner",user_metadata:{full_name:"Demo owner"}} as User;
registerVerifiedShopId(user.id,shop.id);
const menu=sampleMenu as MenuItem[];
const initial=Array.from({length:10},(_,i)=>({id:String(i+1).padStart(8,"0")+"-synthetic",shop_id:1,user_id:"fixture",product_name:i===0?"Extra cheese, polony and Russian with crispy chips":"Kota",total_price:25+i*5,service_fee:0,status:"pending",pickup_status:"pending",payment_status:"unpaid",revision:0,delivery_type:"collection",order_type:"pickup",created_at:new Date(Date.now()-(i*3+1)*60_000).toISOString(),customer_name:i===0?"Long customer name for narrow screen review":"Customer "+(i+1),phone:"",email:"",address:"",city:"",items:[{name:"Cheese and polony kota",price:25+i*5,quantity:1}]})) as Order[];
const archived:Order[]=[
 {...initial[0],id:"00000098-synthetic",customer_name:"Sample collected",status:"completed",pickup_status:"collected",payment_status:"paid",created_at:new Date(Date.now()-60*60_000).toISOString(),completed_at:new Date(Date.now()-30*60_000).toISOString()},
 {...initial[0],id:"00000099-synthetic",customer_name:"Sample cancelled",status:"cancelled",pickup_status:"cancelled",created_at:new Date(Date.now()-90*60_000).toISOString(),completed_at:new Date(Date.now()-45*60_000).toISOString()}
 ];
function Fixture(){
 const [menuFailed,setMenuFailed]=useState(()=>new URLSearchParams(location.search).has("menuFailed"));
 const [menuSnapshot,setMenuSnapshot]=useState(()=>sampleMenu.map(row=>({...row})) as MenuItem[]);
 useEffect(()=>{const refresh=()=>setMenuSnapshot(sampleMenu.map(row=>({...row})) as MenuItem[]);window.addEventListener("merchant-menu-confirmed",refresh);return()=>window.removeEventListener("merchant-menu-confirmed",refresh)},[]);

 const [tab,setTab]=useState("dashboard"),[orders,setOrders]=useState([...initial,...archived]),[nextId,setNextId]=useState(11),[kitchen,setKitchen]=useState(false),[more,setMore]=useState(false),[dark,setDark]=useState(false);
 useEffect(()=>{const listener=(e:Event)=>{const id=(e as CustomEvent).detail.id;setOrders(prev=>prev.map(o=>o.id===id?{...o,status:"preparing",pickup_status:"preparing",revision:1}:o))};window.addEventListener("fixture-accept",listener);return()=>window.removeEventListener("fixture-accept",listener)},[]);
 const nav:MerchantNavItem[]=[{id:"dashboard",label:"Dashboard",icon:LayoutDashboard},{id:"menu",label:"Menu",icon:UtensilsCrossed},{id:"orders",label:"Orders",icon:ReceiptText,badge:orders.filter(o=>o.status==="pending").length},{id:"riders",label:"Riders",icon:Bike},{id:"marketing",label:"Marketing",icon:Megaphone},{id:"payments",label:"Payments",icon:CreditCard},{id:"settings",label:"Settings",icon:Settings}];
 const newSample=()=>{const id=nextId;setNextId(id+1);setOrders(prev=>[{...initial[0],id:String(id).padStart(8,"0")+"-synthetic",customer_name:"New sample "+id,created_at:new Date().toISOString()},...prev])};
 const navigate=(id:string)=>{setTab(id);setMore(false);setKitchen(false)};
 return <div className={dark?"dark":""}><div className="min-h-screen bg-surface text-on-surface font-body pb-28"><Toaster position="top-center" richColors theme={dark?"dark":"light"}/>
 <header className="sticky top-0 z-50 border-b border-outline-variant/20 bg-surface-container-lowest px-3 sm:px-6 py-3"><div className="flex items-center justify-between gap-2 max-w-7xl mx-auto"><LocalEatsLogo width={150} height={40}/><button className="rounded-full border border-outline-variant/40 px-3 min-h-[44px] text-xs font-semibold" onClick={()=>setDark(x=>!x)}>{dark?"Light mode":"Dark mode"}</button></div><p className="text-[11px] font-semibold text-on-surface-variant mt-2">Isolated preview · sample menu edits and orders · no live writes</p><nav className="hidden md:flex mt-3 gap-2 flex-wrap">{nav.map(n=><button key={n.id} aria-current={tab===n.id?"page":undefined} onClick={()=>navigate(n.id)} className={`le-merchant-desktop-tab rounded-full min-h-[44px] px-4 text-sm font-semibold flex items-center gap-2 ${tab===n.id?"bg-primary/10 text-[#9a3412] dark:text-orange-200":"text-on-surface-variant"}`}><n.icon size={16}/>{n.label}</button>)}</nav></header>
 <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4">{tab==="orders"&&<button type="button" onClick={newSample} className="rounded-full min-h-[44px] px-4 font-semibold text-sm bg-primary/10 text-[#9a3412] dark:text-orange-200 mb-3">Add fictional order</button>}
 {tab==="dashboard"?<DashboardOverview orders={orders} loading={false} shops={[shop]} user={user} onRefresh={async()=>new URLSearchParams(location.search).get("verify")==="success"?shop:null} onNavigate={navigate} onEditProfile={()=>navigate("settings")} menuItems={menu} menuReadState="ready" orderReadState="fresh" trialInfo={null} currentShop={shop} darkMode={dark}/>:tab==="orders"?<OrdersManagement orderReadState="fresh" orders={orders} onUpdateStatus={()=>{}} onDeleteAllOrders={()=>{}} loading={false} onRefresh={()=>{}} kitchenMode={kitchen} setKitchenMode={setKitchen} soundAlerts={false} setSoundAlerts={()=>{}} onRequestRider={()=>{}} onUnassignRider={()=>{}} onTabChange={navigate} currentShop={shop}/>:tab==="menu"?<MenuManagement shops={[shop]} user={user} onRetryMenu={()=>setMenuFailed(false)} menuSnapshot={{scope:merchantMenuScope(user.id,shop.id),state:menuFailed?"failed":"ready",items:menuSnapshot}}/>:tab==="payments"?<PaymentHistory shopId={shop.id} currentShop={shop} orders={orders} ordersVerified shopVerified/>:tab==="settings"?<SimpleOpeningHours shop={shop} verified onEditShop={()=>navigate("dashboard")}/>:<section className="rounded-2xl p-6 bg-surface-container-lowest border border-outline-variant/20"><h1 className="text-xl font-bold">{nav.find(n=>n.id===tab)?.label}</h1><p className="text-sm mt-2">This round focuses on Home, Menu and Orders.</p></section>}
 </main>
 {!kitchen&&<MerchantMobileNavigation navItems={nav} activeTab={tab} setActiveTab={navigate} navAttention={{}} isMobileMoreOpen={more} onMore={()=>setMore(x=>!x)}/>}
 {more&&<div className="fixed inset-0 bg-black/30 z-[200] md:hidden flex items-end" onClick={()=>setMore(false)}><section className="w-full rounded-t-[28px] bg-surface-container-lowest p-4" onClick={e=>e.stopPropagation()}><h2 className="text-lg font-bold mb-3">More</h2>{nav.filter(n=>["settings","marketing","payments"].includes(n.id)).map(n=><button key={n.id} className="min-h-[52px] w-full flex items-center gap-3 text-left font-semibold" onClick={()=>navigate(n.id)}><n.icon size={20}/>{n.label}</button>)}<button className="min-h-[44px] text-primary font-semibold" onClick={()=>setMore(false)}>Close</button></section></div>}
 </div></div>
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
