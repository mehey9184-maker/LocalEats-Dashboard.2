-- SYNTHETIC ONLY. Install exactly the three observed stage fences; never disable/drop them.
CREATE TRIGGER l3_n8o_orders_hard_off BEFORE INSERT OR DELETE OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION l3_n8o_staging_pickup_writes_disabled();
CREATE TRIGGER l3_n8o_events_hard_off BEFORE INSERT OR DELETE OR UPDATE ON public.pickup_order_events FOR EACH ROW EXECUTE FUNCTION l3_n8o_staging_pickup_writes_disabled();
CREATE TRIGGER l3_n8o_outbox_hard_off BEFORE INSERT OR DELETE OR UPDATE ON public.pickup_push_outbox FOR EACH ROW EXECUTE FUNCTION l3_n8o_staging_pickup_writes_disabled();
