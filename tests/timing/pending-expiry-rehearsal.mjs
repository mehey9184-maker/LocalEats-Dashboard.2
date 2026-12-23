// Disposable PGlite only; schema names and simulated time may not be used in production.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const {PGlite}=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const t="2026-12-24T10:00:00Z", at=s=>new Date(Date.parse(t)+s*1000).toISOString();
const value=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const claim=(now)=>value("select timing_fixture.process_due($1)",[at(now)]);
const accept=(id,revision,now)=>value("select timing_fixture.accept_order($1,$2,$3)",[id,revision,at(now)]);
try{
 await db.exec(readFileSync("tests/timing/pending-expiry-fixture.sql","utf8"));
 await db.query("insert into timing_fixture.orders(id,sent_at) values('reminder',$1)",[t]);
 assert.deepEqual(await claim(119),[]);
 assert.deepEqual(await claim(120),[{order_id:"reminder",kind:"merchant_reminder"}]);
 assert.deepEqual(await claim(121),[]);
 assert.deepEqual(await claim(299),[]);
 assert.deepEqual(await claim(300),[{order_id:"reminder",kind:"system_expiry"}]);
 assert.deepEqual(await claim(301),[]);
 assert.equal(await accept("reminder",0,301),false);
 assert.equal(await value("select status from timing_fixture.orders where id='reminder'"),"expired_by_system");
 await db.query("insert into timing_fixture.orders(id,sent_at) values('accepted',$1),('late-accept',$1),('cancelled',$1),('stale',$1)",[t]);
 assert.equal(await accept("accepted",0,299),true);
 assert.equal(await accept("late-accept",0,300),false,"deadline applies even before due worker runs");
 await db.exec("update timing_fixture.orders set status='cancelled',revision=1 where id='cancelled';update timing_fixture.orders set revision=1 where id='stale'");
 assert.equal(await accept("stale",0,299),false);
 assert.deepEqual(await claim(300),[{order_id:"late-accept",kind:"system_expiry"},{order_id:"stale",kind:"system_expiry"}]);
 assert.equal(await value("select count(*)::int from timing_fixture.intents where kind='system_expiry'"),3);
 assert.equal(await value("select count(*)::int from timing_fixture.intents where order_id in ('accepted','cancelled')"),0);
 assert.equal(await value("select count(*)::int from timing_fixture.orders where status='expired_by_system'"),3);
 assert.equal(await value("select count(*)::int from timing_fixture.orders where payment<>'unpaid'"),0);
 // Synthetic rush: a single claim processes at most the declared batch size.
 await db.query("insert into timing_fixture.orders(id,sent_at) select 'rush-'||n,$1 from generate_series(1,25) n",[t]);
 assert.equal((await claim(300)).length,10);
 assert.equal((await claim(300)).length,10);
 assert.equal((await claim(300)).length,5);
 assert.deepEqual(await claim(300),[]);
 assert.equal(await value("select count(*)::int from timing_fixture.intents where kind='system_expiry'"),28);
 console.log("PASS synthetic 119/120 and 299/300s boundaries, both sequential race orderings, no duplicate/stale/cancelled transition, no payment mutation, bounded 10+10+5 rush");
}finally{await db.close();}
