-- Synthetic isolated schema, deliberately not a migration. Test clock is supplied.
create schema timing_fixture;
create table timing_fixture.orders(
 id text primary key,sent_at timestamptz not null,
 status text not null default 'pending',revision integer not null default 0,
 payment text not null default 'unpaid',reminded boolean not null default false,
 next_due timestamptz
);
create function timing_fixture.init_due() returns trigger language plpgsql as $$begin new.next_due:=new.sent_at+interval '2 minutes';return new;end$$;
create trigger fixture_init_due before insert on timing_fixture.orders for each row execute function timing_fixture.init_due();
create index fixture_pending_due on timing_fixture.orders(next_due,id) where status='pending';
create table timing_fixture.intents(order_id text not null references timing_fixture.orders(id),kind text not null,primary key(order_id,kind));
-- Candidate batch is due-only and locks rows before checking the simulated clock.
-- No provider, network, production role, or real order is referenced.
create function timing_fixture.process_due(now_at timestamptz) returns jsonb language plpgsql as $$
declare candidate timing_fixture.orders%rowtype; action text; results jsonb:='[]'::jsonb;
begin
 for candidate in select * from timing_fixture.orders
   where status='pending' and next_due<=now_at
   order by next_due,id limit 10 for update skip locked
 loop
   if candidate.status<>'pending' then continue;end if;
   if now_at>=candidate.sent_at+interval '5 minutes' then
     update timing_fixture.orders set status='expired_by_system',revision=revision+1,next_due=null where id=candidate.id and revision=candidate.revision and status='pending';
     action:='system_expiry';
   elsif not candidate.reminded and now_at>=candidate.sent_at+interval '2 minutes' then
     update timing_fixture.orders set reminded=true,next_due=sent_at+interval '5 minutes' where id=candidate.id and revision=candidate.revision and status='pending';
     action:='merchant_reminder';
   else continue;
   end if;
   if found then
     insert into timing_fixture.intents values(candidate.id,action) on conflict do nothing;
     if found then results:=results||jsonb_build_array(jsonb_build_object('order_id',candidate.id,'kind',action));end if;
   end if;
 end loop;
 return results;
end$$;
create function timing_fixture.accept_order(order_id text,expected_revision integer,now_at timestamptz) returns boolean language plpgsql as $$
declare candidate timing_fixture.orders%rowtype;
begin
 select * into candidate from timing_fixture.orders where id=order_id for update;
 if not found or candidate.status<>'pending' or candidate.revision<>expected_revision or
 now_at>=candidate.sent_at+interval '5 minutes' then return false;end if;
 update timing_fixture.orders set status='preparing',revision=revision+1,next_due=null
 where id=order_id and revision=expected_revision and status='pending';
 return found;
end$$;
