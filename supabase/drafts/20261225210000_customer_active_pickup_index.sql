-- DRAFT ONLY: owner/staging approval and real schema/query-plan review before apply.
-- Supports the authenticated active-pickup read without walking archived rows.
-- CONCURRENTLY must execute outside a transaction on a compatible environment.
create index concurrently if not exists orders_customer_active_pickup_read_idx
on public.orders (user_id, created_at desc, id desc)
where delivery_type = 'collection'
  and (status is null or status not in ('collected','cancelled','completed','rejected','declined','delivered'));
