// Offline fixture only. Build API first; run from localeats-api with optional --summary and ADMIN_OWNER_OVERVIEW_CACHE_ENABLED=true. No credentials or network beyond loopback.
import express from 'express';
import {once} from 'node:events';
import {createAdminOverviewRouter} from '../dist/routes/adminOverview.js';
import {createAdminUserRouter} from '../dist/routes/adminUsers.js';
const calls={overview:0,list:0,details:0};
const users=Array.from({length:25},(_,i)=>({uid:'fixture-user-'+String(i).padStart(3,'0'),email:'customer'+i+'@example.invalid',displayName:'Fictional Customer '+i,disabled:false,emailVerified:true,metadata:{creationTime:'Wed, 23 Dec 2026 10:00:00 GMT',lastSignInTime:'Wed, 23 Dec 2026 12:00:00 GMT'},passwordHash:'do-not-return'}));
const auth=(req,res,next)=>{req.authUser={uid:'owner',email:null};next()},role=(req,res,next)=>{req.adminUser={firebase_uid:'owner',role:'super_admin'};next()};
const app=express();app.use(express.json());
const fixture=days=>{const end=Date.UTC(2026,11,24),series=Array.from({length:days},(_,i)=>({date:new Date(end-(days-1-i)*86400000).toISOString().slice(0,10),orders:i===days-1?2:0}));return {as_of:'2026-12-24T09:00:00Z',days,timezone:'Africa/Johannesburg',period_start:series[0].date,period_end:series.at(-1).date,profile_records:25,registered_auth_accounts:null,signup_series:null,shops:{total:3,approved_active:1,pending_review:2},orders:{total:2,pending:1,preparing:0,ready:1,collected_paid:0,cancelled:0,other:0},order_series:series}};
app.use('/overview',createAdminOverviewRouter(async(_u,d)=>{calls.overview++;return fixture(d)},auth,role,()=>'owner'));
app.use('/users',createAdminUserRouter({async listUsers(){calls.list++;return {users}},async getUser(uid){calls.details++;return users.find(x=>x.uid===uid)},async getUserByEmail(e){calls.details++;return users.find(x=>x.email===e)}},auth,role,()=>'owner'));
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
try{const base='http://127.0.0.1:'+server.address().port;
let overviewBytes=0;
for(let i=0;i<3;i++){const r=await fetch(base+'/overview?days=7');if(!r.ok)throw Error('overview '+r.status);overviewBytes+=(await r.arrayBuffer()).byteLength;}
const mode=process.argv.includes('--summary')?'&view=summary':'';
const u=await fetch(base+'/users?limit=25'+mode);if(!u.ok)throw Error('list '+u.status);const bytes=(await u.arrayBuffer()).byteLength;
let detailBytes=null;
if(mode){const d=await fetch(base+'/users/details',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:users[0].uid})});if(!d.ok)throw Error('detail '+d.status);detailBytes=(await d.arrayBuffer()).byteLength;}
console.log(JSON.stringify({calls,overviewBytes,overviewReads:3,listBytes:bytes,listRows:25,detailBytes}));
}finally{server.close();await once(server,'close')}
