import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {OrdersFocusedWorkspace} from "../src/components/OrdersFocusedWorkspace";
import {LocalEatsLogo} from "../src/components/LocalEatsLogo";
import {ticketItemSummary} from "../src/services/merchantPickupPresentation";
import type {Order,Shop} from "../src/types";
import "../src/index.css";
// Entirely fictional records. No authentication, production service or writable endpoint.
const shop={id:"shop-my-kota-ivory-park",name:"My-Kota · TEST SHOP",owner_id:"fixture-owner"} as Shop;
const now=Date.now(),past=(minutes:number)=>new Date(now-minutes*60000).toISOString();
function sample(id:string,status:Order["status"],minutes:number,quantity:number,paid=false):Order {
 return {id,shop_id:shop.id,user_id:"fixture-customer",customer_name:"Sample customer",product_name:"Kota",status,pickup_status:status==="ready"?"ready_for_pickup":status==="completed"?"collected":status,delivery_type:"collection",payment_status:paid?"paid":"unpaid",revision:status==="ready"?2:status==="completed"?4:0,total_price:quantity*25,service_fee:0,items:[{name:"Cheese and polony kota",quantity,price:25,unit_price:25,line_total:quantity*25}],created_at:past(minutes),updated_at:past(0),phone:"",email:"",address:"",city:""} as unknown as Order;
}
const orders=[sample("aaa10001-fixture","pending",8,1),sample("aaa10002-fixture","pending",3,2),sample("bbb20001-fixture","ready",4*1440,1,true),sample("bbb20002-fixture","ready",5,2),sample("ccc30001-fixture","completed",2,2,true),sample("ccc30002-fixture","completed",30*1440,1,true)];
orders[5].updated_at=past(30*1440);
function Preview(){
 const [view,setView]=useState<"active"|"history">("active");
 const [start,setStart]=useState(""),[end,setEnd]=useState("");
 const terminal=orders.filter(o=>o.status==="completed");
 return <div className="min-h-screen bg-surface text-on-surface font-body">
  <header className="border-b border-outline-variant/20 bg-surface-container-lowest px-4 py-3"><LocalEatsLogo width={150} height={40}/><p className="font-semibold text-xs">Isolated preview · fictional records · no live writes</p></header>
  <div className="max-w-7xl mx-auto p-3 sm:p-5">
   <OrdersFocusedWorkspace fixedCompact shop={shop} realOrders={view==="active"?orders.filter(o=>o.status!=="completed"):terminal} fakeOrders={[]} onDemoAction={()=>{}} incoming={false} onSimulate={()=>{}} onSimulateBatch={()=>{}} onClear={()=>{}} styleStorageKey="pickup-clarity-preview-only" completedRealOrders={[terminal[0]]} viewMode={view} onViewModeChange={setView}
    renderRealOrder={o=><p className="text-sm">{ticketItemSummary(o)} · {o.payment_status==="paid"?"Simulated payment confirmed":"Simulated payment pending"}</p>}
    onRefresh={()=>{}} onExportCSV={()=>{}} onExportJSON={()=>{}} soundAlerts={false} setSoundAlerts={()=>{}} kitchenMode={false} setKitchenMode={()=>{}} maxConcurrentOrders={10} setMaxConcurrentOrders={()=>{}} startDate={start} endDate={end} setStartDate={setStart} setEndDate={setEnd}/>
   <p className="text-xs text-on-surface-variant">Payment and fulfillment controls disabled. This preview illustrates ticket clarity only, not live orders.</p>
  </div>
 </div>;
}
createRoot(document.getElementById("root")!).render(<Preview/>);
