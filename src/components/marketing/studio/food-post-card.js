import * as h from 'react/jsx-runtime';
import * as React from 'react';
const shopIcon = () => h.jsx("svg",{viewBox:"0 0 24 24",width:22,height:22,fill:"none",stroke:"currentColor",strokeWidth:1.8,"aria-hidden":true,children:h.jsx("path",{d:"M3 9h18l-2-5H5L3 9Zm2 0v11h14V9M9 20v-6h6v6M7 9v3m5-3v3m5-3v3"})});
const heart = () => h.jsx("svg",{viewBox:"0 0 24 24",width:21,height:21,fill:"none",stroke:"currentColor",strokeWidth:1.7,"aria-hidden":true,children:h.jsx("path",{d:"M20.8 8.6c0 4-5 7-8.8 10-3.8-3-8.8-6-8.8-10a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"})});
export function FoodPostCard({shopName,item,caption,kind,usePhoto}){
 const [failed,setFailed] = React.useState(false);
 React.useEffect(()=>setFailed(false),[item?.imageUrl]);
 const name = item?.name || (kind==="Shop update"?"From our kitchen":"Your next favourite");
 const price = item ? new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR",maximumFractionDigits:Number.isInteger(item.price)?0:2,minimumFractionDigits:Number.isInteger(item.price)?0:2}).format(item.price).replace(/\s+/g,"") : "";
 const isPhoto = kind!=="Shop update" && usePhoto && item?.imageUrl && !failed;
 const bold = kind==="New dish";
 const announcement = kind==="Shop update";
 const eyebrow = announcement?"SHOP UPDATE":bold?"ON THE MENU":"FOOD SPOTLIGHT";
 const message=caption.trim() || (announcement?"":item?.description || "");
 return h.jsxs("article",{className:"le-food-card",children:[
  h.jsxs("header",{className:"le-food-head",children:[h.jsx("div",{className:"le-food-avatar",children:shopIcon()}),h.jsxs("div",{children:[h.jsx("strong",{children:shopName||"Your kitchen"}),h.jsx("span",{children:"Local food · Pickup"})]})]}),
  isPhoto ? h.jsxs("div",{className:"le-food-photo"+(bold?" le-food-feature":""),children:[bold&&h.jsxs("div",{className:"le-food-feature-copy",children:[h.jsx("span",{children:"ON THE MENU"}),h.jsx("h4",{children:name}),h.jsx("strong",{children:price})]}),h.jsx("img",{src:item.imageUrl,alt:item.name,loading:"lazy",onError:()=>setFailed(true)}),!bold&&price&&h.jsx("span",{className:"le-food-price",children:price})]})
   : h.jsxs("div",{className:`le-food-poster ${kind==="New dish"?"le-food-bold":kind==="Shop update"?"le-food-update":""}`,children:[h.jsx("div",{className:"le-food-poster-orb","aria-hidden":true}),h.jsx("span",{className:"le-food-eyebrow",children:eyebrow}),h.jsx("h4",{children:announcement?message||"Your shop update":name}),price&&h.jsx("strong",{className:"le-food-poster-price",children:price})]}),
  h.jsxs("div",{className:"le-food-body",children:[isPhoto&&!bold?h.jsx("h4",{children:name}):null,message&&!announcement?h.jsx("p",{children:message}):null,h.jsxs("div",{className:"le-food-actions",children:[h.jsxs("span",{className:"le-food-like",title:"Reactions are illustrative in this preview",children:[heart()," Like"]}),h.jsxs("span",{className:"le-food-cta",title:"Illustrative customer action; not a live link",children:["View menu ",h.jsx("span",{"aria-hidden":true,children:"→"})]})]}),
    h.jsxs("div",{className:"le-food-partner",children:[h.jsx("img",{src:"/icon.svg",alt:"",width:17,height:17}),"In partnership with LocalEats"]})]})
 ]});
}
