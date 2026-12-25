import React from 'react';
import {createRoot} from 'react-dom/client';
import {Marketing} from '../src/components/Marketing';
import {LegalDocsModal} from '../src/components/LegalDocsModal';
import {registerVerifiedShopId} from '../src/utils/shopOwnership';
import type {Shop,MenuItem} from '../src/types';
import '../src/index.css';
const user={id:'fixture-merchant'};
const shop:Shop={id:'fixture-shop',owner_id:user.id,name:'Example Kitchen',approval_status:'approved'};
const menu=(id:string,name:string,price:number,available:boolean,shop_id='fixture-shop'):MenuItem=>({id,shop_id,name,price,is_available:available,created_at:'2026-01-01',image_url:''});
registerVerifiedShopId(user.id,shop.id);
function Fixture(){
  const [legal,setLegal]=React.useState(false);
  const [fresh,setFresh]=React.useState(new URLSearchParams(location.search).has('fresh'));
  return <><button onClick={()=>setLegal(true)}>Legal information fixture</button><button onClick={()=>setFresh(false)}>Remove menu fixture</button><Marketing user={user} currentShop={shop} shops={[shop]} menuItems={fresh?[menu('meal-1','Bean stew',27.50,true),menu('meal-2','Sold out meal',2,false),menu('meal-3','Foreign meal',20,true,'other-shop')]:[]}/><LegalDocsModal isOpen={legal} onClose={()=>setLegal(false)}/></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
