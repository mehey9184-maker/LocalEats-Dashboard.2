import React from 'react';
import { createRoot } from 'react-dom/client';
import { ShopProfile } from '../src/components/ShopProfile';
import '../src/index.css';
const missing=new URLSearchParams(location.search).has('missing');
const shop={id:'fictional-shop',owner_id:'fictional-merchant',name:'Sample Kitchen',is_active:true,approval_status:'approved' as const,
  ...(missing ? {}:{latitude:-26.123,longitude:28.123,opening_time:'09:00',closing_time:'17:30',city:'Sample City',location:'Example Street'})};
createRoot(document.getElementById('root')!).render(<ShopProfile shop={shop}/>);
