// Real Merchant components with entirely fictional in-memory data. No network or live writes.
export const sampleMenu=Array.from({length:12},(_,i)=>({id:"demo-meal-"+i,shop_id:1,name:i===0?"Extra cheese, polony and Russian with crispy chips":i===1?"Braai chicken with a generous side of pap and chakalaka":"Kota "+(i+1),price:25+i*5,image_url:"",is_available:i!==3,created_at:"2026-12-22T12:00:00Z",category:i===1||i%4===3?"Braai":"Kota",description:i%3===0?"Freshly prepared":""}));
export const MerchantApi={getMenuItems:async(shopId:string)=>{if(shopId!=="1")throw Error("Fixture shop only");return sampleMenu.map(x=>({...x}))},getPendingPickupCommandPath:()=>null,transitionPickupOrder:async(order:{id:string},action:string)=>{if(action!=='accept'||!order.id.endsWith('-synthetic'))throw Error('Fixture only accepts synthetic orders');await new Promise(resolve=>setTimeout(resolve,350));window.dispatchEvent(new CustomEvent('fixture-accept',{detail:{id:order.id}}));return {};},writeMenuItem:async(shopId:string|number,itemId:string|number,action:string,changes:Record<string,unknown>,expected?:Record<string,unknown>)=>{
 if(String(shopId)!=="1"||!["update","create"].includes(action))throw Error("Fixture shop only.");
 if(Object.keys(changes).some(k=>!["name","price","category","description","is_available"].includes(k)))throw Error("Unsupported demo field.");
 const index=sampleMenu.findIndex(x=>String(x.id)===String(itemId));
 if(action==="update"&&index<0)throw Error("Sample item no longer exists.");
 if(action==="create"&&index>=0)throw Error("Sample ID already exists.");
 if(expected&&index>=0&&Object.entries(expected).some(([k,v])=>((sampleMenu[index] as Record<string,unknown>)[k]??null)!==v))throw Error("Sample item changed; refresh before saving.");
 await new Promise(resolve=>setTimeout(resolve,450));
 const updated={...(index>=0?sampleMenu[index]:{id:String(itemId),shop_id:1,name:"",price:0,image_url:"",is_available:true,created_at:new Date().toISOString(),category:"",description:""}),...changes};
 if(!updated.name||!Number.isFinite(Number(updated.price))||Number(updated.price)<0)throw Error("Invalid sample item.");
 if(index>=0)sampleMenu[index]=updated;else sampleMenu.push(updated);window.dispatchEvent(new Event("merchant-menu-confirmed"));return {...updated};
 },writeMenuPhoto:async()=>{throw Error("Preview only. No live uploads.")}};
export class MerchantApiError extends Error {}
