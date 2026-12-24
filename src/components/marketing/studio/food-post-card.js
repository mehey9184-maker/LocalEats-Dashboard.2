import * as h from 'react/jsx-runtime';
import * as React from 'react';
import {normalizePostStyle} from './post-model.mjs';
const shopIcon = () => h.jsx("svg",{viewBox:"0 0 24 24",width:22,height:22,fill:"none",stroke:"currentColor",strokeWidth:1.8,"aria-hidden":true,children:h.jsx("path",{d:"M3 9h18l-2-5H5L3 9Zm2 0v11h14V9M9 20v-6h6v6M7 9v3m5-3v3m5-3v3"})});
const heart = () => h.jsx("svg",{viewBox:"0 0 24 24",width:21,height:21,fill:"none",stroke:"currentColor",strokeWidth:1.7,"aria-hidden":true,children:h.jsx("path",{d:"M20.8 8.6c0 4-5 7-8.8 10-3.8-3-8.8-6-8.8-10a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"})});
export function FoodPostCard({shopName,item,caption,kind,usePhoto,style}){
 const [failed,setFailed] = React.useState(false);
 React.useEffect(()=>setFailed(false),[item?.imageUrl]);
 const look=normalizePostStyle(style,kind);
 const announcement=kind==="Shop update",name=item?.name||"Choose a menu item";
 const price = item ? new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR",maximumFractionDigits:Number.isInteger(item.price)?0:2,minimumFractionDigits:Number.isInteger(item.price)?0:2}).format(item.price).replace(/\s+/g,"") : "";
 const isPhoto = !announcement && look!=='text' && usePhoto && item?.imageUrl && !failed;
 const eyebrow = announcement?"SHOP UPDATE":kind==="New dish"?"ON THE MENU":"FROM OUR MENU";
 const message=String(caption||'').trim() || (announcement?"":item?.description || "");
 const posterTitle=announcement?message||"Write a shop update":name;
 const picture=()=>h.jsx("img",{src:item.imageUrl,alt:item.name,loading:"lazy",onError:()=>setFailed(true)});
 const copy=()=>h.jsxs("div",{className:"le-post-visual-copy",children:[h.jsx("span",{className:"le-food-eyebrow",children:eyebrow}),h.jsx("h4",{children:posterTitle}),price&&h.jsx("strong",{className:"le-food-poster-price",children:price})]});
 const simplePhoto=isPhoto&&look==='photo';
 let artwork=simplePhoto?h.jsxs("div",{className:"le-food-photo le-post-hero",children:[picture(),price&&h.jsx("span",{className:"le-food-price",children:price})]})
 :h.jsxs("div",{className:"le-post-art le-post-art-"+look+(isPhoto?" has-photo":"")+(announcement?" is-update":""),children:[h.jsx("div",{className:"le-food-poster-orb","aria-hidden":true}),copy(),isPhoto?h.jsx("div",{className:"le-post-art-image",children:picture()}):null]});
 return h.jsxs("article",{className:"le-food-card le-post-look-"+look,"aria-label":"Customer post preview",children:[
  h.jsxs("header",{className:"le-food-head",children:[h.jsx("div",{className:"le-food-avatar",children:shopIcon()}),h.jsxs("div",{children:[h.jsx("strong",{children:shopName||"Your kitchen"}),h.jsx("span",{children:"Local food · Pickup"})]})]}),
  artwork,
  h.jsxs("div",{className:"le-food-body",children:[simplePhoto?h.jsx("h4",{children:name}):null,message&&!announcement?h.jsx("p",{children:message}):null,h.jsxs("div",{className:"le-food-actions",children:[h.jsxs("span",{className:"le-food-like",title:"Reactions are illustrative in this preview",children:[heart()," Like"]}),h.jsxs("span",{className:"le-food-cta",title:"Illustrative customer action; not a live link",children:["View menu ",h.jsx("span",{"aria-hidden":true,children:"→"})]})]}),
    h.jsxs("div",{className:"le-food-partner",children:[h.jsx("img",{src:"/icon.svg",alt:"",width:17,height:17}),"In partnership with LocalEats"]})]})
 ]});
}
