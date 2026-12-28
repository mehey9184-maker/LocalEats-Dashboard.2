import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PaymentHistory} from '../src/components/PaymentHistory';
import {NotificationCenterSidePanel} from '../src/components/NotificationCenterSidePanel';
import {OrdersManagement} from '../src/components/OrdersManagement';
import type {MerchantReadState} from '../src/services/merchantOrderPresentation';
import type {Order,Shop} from '../src/types';
import '../src/index.css';
const shop={id:1,name:"Synthetic shop",owner_id:"fixture",approval_status:"approved"} as Shop;
const row={id:"synthetic-001",shop_id:1,user_id:"fictional",product_name:"Kota",total_price:25,status:"pending",pickup_status:"pending",payment_status:"unpaid",revision:0,delivery_type:"collection",order_type:"pickup",created_at:"2026-12-24T22:15:00Z",customer_name:"Synthetic guest",phone:"",email:"",address:"",city:"",items:[{name:"Kota",price:25,quantity:1}]} as Order;
function Fixture(){
 const [view,setView]=useState('payments'),[state,setState]=useState<MerchantReadState>('fresh'),[notice,setNotice]=useState(false),[kitchen,setKitchen]=useState(false),[empty,setEmpty]=useState(false);
 const orders:Order[]=empty?[]:view==='payments' ? [
   row,
   {...row,id:'paid-002',customer_name:'Paid guest',payment_status:'paid',pickup_status:'collected',revision:4},
   {...row,id:'void-003',customer_name:'Cancelled guest',pickup_status:'cancelled',revision:1},
 ] : [row];
 return <main className="p-2"><div className="flex flex-wrap gap-2"><button onClick={()=>setView('orders')}>Orders fixture</button><button onClick={()=>setNotice(true)}>Summary fixture</button><button onClick={()=>setState('failed')}>Stall fixture</button><button onClick={()=>setEmpty(true)}>Empty fixture</button><button onClick={()=>setState('fresh')}>Restore fixture</button></div>
 {view==='payments'?<PaymentHistory shopId={1} currentShop={shop} orders={orders} ordersVerified={state==='fresh'} shopVerified/>:<OrdersManagement orders={orders} orderReadState={state} onUpdateStatus={()=>{}} onDeleteAllOrders={()=>{}} loading={false} onRefresh={()=>setState('fresh')} kitchenMode={kitchen} setKitchenMode={setKitchen} soundAlerts={false} setSoundAlerts={()=>{}} onRequestRider={()=>{}} onUnassignRider={()=>{}} onTabChange={()=>{}} currentShop={shop}/>}
 <NotificationCenterSidePanel isOpen={notice} onClose={()=>setNotice(false)} orders={orders} menuItems={[]} orderState={state} menuState={state} onRetry={()=>setState('fresh')}/></main>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
