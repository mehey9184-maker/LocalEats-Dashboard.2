import React,{useEffect,useRef,useState} from 'react';import {createRoot} from 'react-dom/client';
import {createMerchantOrderReadCoordinator} from '../src/services/merchantOrderRecovery';
import {MerchantOrderReadWarning} from '../src/components/MerchantOrderReadWarning';
import '../src/index.css';
const scope='fixture-merchant:fixture-shop';type Row={id:string;status:string;payment:string;total:number};
const before={id:'Verified pickup A',status:'Pending',payment:'Unpaid',total:25};
function Demo(){
 const [reader]=useState(()=>createMerchantOrderReadCoordinator<Row>({timeoutMs:90}));
 useEffect(()=>{reader.activate(scope);return()=>reader.activate(null);},[reader]);
 const [rows,setRows]=useState<Row[]>([before]),[state,setState]=useState<'fresh'|'failed'>('fresh');const [last,setLast]=useState(()=>Date.now());
 const release=useRef<(()=>void)|null>(null);const reads=useRef(0);
 const read=async(stall=false)=>{
  const result=await reader.refresh(scope,async()=>{reads.current++;if(stall)return new Promise<Row[]>(resolve=>{release.current=()=>resolve([{...before,id:'Late expired pickup'}])});return [{...before,id:'Verified pickup B'}];});
  if(!reader.isCurrent(scope,result))return;
  if(result.kind==='failed')setState('failed');if(result.kind==='fresh'){setRows(result.rows);setLast(Date.now());setState('fresh');}
 };
 return <main className="p-4 max-w-xl mx-auto"><h1>Isolated order-reader fixture</h1><p role="status">{state==='failed'?'Last verified rows':'Verified inbox'}</p>{state==='failed'&&<MerchantOrderReadWarning lastSuccessAt={last} onRetry={()=>void read()}/>}
  <ul>{rows.map(row=><li key={row.id}>{row.id} · {row.status} · {row.payment} · R {row.total.toFixed(2)}</li>)}</ul>
  <button type="button" onClick={()=>void read(true)}>Stall next sync</button><button type="button" onClick={()=>release.current?.()}>Release expired response</button>
 </main>;
}
createRoot(document.getElementById('root')!).render(<Demo/>);
