import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {authorizedWorkerStorage, installation} from "./helpers/merchant-push-worker.mjs";
import {readFileSync} from "node:fs";
const sw=readFileSync(new URL("../public/firebase-messaging-sw.js",import.meta.url),"utf8");
const cover="https://res.cloudinary.com/qar6mljr/image/upload/w_400,q_auto,f_auto/v123/shop-cover.jpg";
async function show(data,saveData=false,failRich=false,appDataSaver=false){
 let handler;const alerts=[];
 const storage=authorizedWorkerStorage();
 const self={caches:{match:async(path,options)=>options.cacheName==="localeats-notification-settings-v1"
    ? (appDataSaver?{text:async()=>"true"}:undefined) : storage.match(path,options)},location:{origin:"https://example.invalid"},navigator:{connection:{saveData},locks:storage.locks},registration:{showNotification:async(title,options)=>{if(failRich&&options.image)throw Error("Unsupported image");alerts.push({title,options})}},addEventListener:(name,fn)=>{if(name==="push")handler=fn}};
 vm.runInNewContext(sw,{self,URL,importScripts:()=>{},firebase:{initializeApp:()=>{},messaging:()=>{}},clients:{matchAll:async()=>[]}});
 const promises=[];handler({data:{json:()=>({from:"281496568360",data:{type:"pickup_new_order",order_id:"fixture",installation_id:installation,...data}})},waitUntil:p=>promises.push(p)});await Promise.all(promises);return alerts;
}
test("recognized pickup has matching app identity and real public shop cover",async()=>{
 const [alert]=await show({shop_name:"My-Kota",shop_cover_url:cover});
 assert.equal(alert.title,"LocalEats · New pickup order");
 assert.equal(alert.options.icon,"/pwa-icon-192.png");
 assert.equal(alert.options.badge,"/notification-badge.png");
 assert.equal(alert.options.image,cover);
 assert.match(alert.options.body,/My-Kota/);
 assert.doesNotMatch(JSON.stringify(alert.options.data),/fixture|My-Kota|http/);
});
test("plain notification works without cover, on Data Saver and when image is rejected",async()=>{
 for(const alerts of [await show({}),await show({shop_name:"My-Kota",shop_cover_url:cover},true),await show({shop_name:"My-Kota",shop_cover_url:cover},false,false,true),await show({shop_name:"My-Kota",shop_cover_url:cover},false,true),await show({shop_name:"bad\nname",shop_cover_url:"https://evil.invalid/image.png"})] ){assert.equal(alerts.length,1);assert.equal(alerts[0].options.image,undefined);assert.doesNotMatch(alerts[0].options.body,/bad\nname/);}
});
test("untrusted cloud, query or redirect URL never becomes an image",async()=>{
 for(const bad of [cover+"?secret=x",cover.replace("qar6mljr","other-cloud"),cover.replace("res.cloudinary.com","res.cloudinary.com.evil.invalid"),"https://res.cloudinary.com/qar6mljr/image/fetch/https://evil.invalid/x.png"]){
   const [alert]=await show({shop_cover_url:bad});assert.equal(alert.options.image,undefined);
 }
});
