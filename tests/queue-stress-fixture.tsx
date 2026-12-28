import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {OrdersManagement} from '../src/components/OrdersManagement';
import type {Order} from '../src/types';
import '../src/index.css';
const rows=Array.from({length:10},(_,i)=>({id:String(i+1).padStart(8,'0')+'-synthetic',shop_id:1,user_id:'fixture',product_name:'Kota',total_price:25,status:'pending',pickup_status:'pending',payment_status:'unpaid',revision:0,delivery_type:'collection',order_type:'pickup',created_at:new Date().toISOString(),customer_name:'Customer '+(i+1),phone:'',email:'',address:'',city:'',items:[{name:'Cheese and polony kota',price:25,quantity:1}]})) as Order[];
function Fixture(){const [orders,setOrders]=useState(rows);const [kitchen,setKitchen]=useState(false); const [accepted,setAccepted]=useState<string[]>([]);
useEffect(()=>{const listener=(e:Event)=>{const id=(e as CustomEvent).detail.id;setAccepted(prev=>[...prev,id]);setOrders(prev=>prev.map(o=>o.id===id?{...o,status:'preparing',pickup_status:'preparing',revision:1}:o));};window.addEventListener('fixture-accept',listener);return()=>window.removeEventListener('fixture-accept',listener);},[]);
return <main className="p-2 sm:p-5"><h1>Isolated test: 10 simultaneous orders. No real orders or payments.</h1><p data-testid="accepted">{accepted.join(',')}</p><OrdersManagement orders={orders} onUpdateStatus={()=>{}} onDeleteAllOrders={()=>{}} loading={false} orderReadState="fresh" onRefresh={()=>{}} kitchenMode={kitchen} setKitchenMode={setKitchen} soundAlerts={false} setSoundAlerts={()=>{}} onRequestRider={()=>{}} onUnassignRider={()=>{}} onTabChange={()=>{}} currentShop={{id:1,name:"Fictional Kitchen",approval_status:"approved"}}/></main>;}
createRoot(document.getElementById('root')!).render(<Fixture/>);
