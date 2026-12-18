-- SYNTHETIC ONLY. Generated from 2026-12-18 read-only staging public catalog metadata.
-- No rows, credentials, actual backups, managed schema or provider URLs.
-- NOT a deployment migration. Requires prior local synthetic roles.
BEGIN;
CREATE TABLE public."menu_items" (
  "id" text NOT NULL,
  "shop_id" text NOT NULL,
  "name" text NOT NULL,
  "price" numeric(10,2) NOT NULL,
  "description" text,
  "image_url" text,
  "category" text,
  "is_available" boolean DEFAULT true NOT NULL,
  "popularity_score" integer DEFAULT 0 NOT NULL,
  "customizations" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."orders" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "shop_id" text NOT NULL,
  "user_id" text,
  "rider_id" uuid,
  "product_name" text,
  "product_variant" text,
  "total_price" numeric NOT NULL,
  "price" numeric,
  "status" text,
  "delivery_status" text,
  "payment_method" text,
  "customer_name" text,
  "phone" text,
  "email" text,
  "address" text,
  "city" text,
  "lat" numeric,
  "lng" numeric,
  "merchant_rating" numeric,
  "acceptance_message" text,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
  "delivery_fee" numeric,
  "service_fee" numeric,
  "discount_amount" numeric,
  "tip_amount" numeric,
  "idempotency_key" text,
  "items" jsonb,
  "delivery_type" text,
  "payment_status" text,
  "create_intent_hash" text,
  "revision" bigint
);
CREATE TABLE public."pickup_order_events" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL,
  "revision" bigint NOT NULL,
  "command_id" uuid NOT NULL,
  "command_hash" text NOT NULL,
  "kind" text NOT NULL,
  "actor_uid" text NOT NULL,
  "recipient_uid" text,
  "occurred_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
CREATE TABLE public."pickup_push_outbox" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "event_id" uuid NOT NULL,
  "subscription_id" uuid NOT NULL,
  "state" text DEFAULT 'pending'::text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "next_attempt_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
  "lease_until" timestamp with time zone,
  "sent_at" timestamp with time zone
);
CREATE TABLE public."pickup_push_subscriptions" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL,
  "installation_id" uuid NOT NULL,
  "fcm_token" text,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT statement_timestamp() NOT NULL
);
CREATE TABLE public."shops" (
  "id" text NOT NULL,
  "owner_id" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "story" text,
  "location" text NOT NULL,
  "category" text DEFAULT 'Kota'::text NOT NULL,
  "logo_url" text,
  "rating" numeric(3,2),
  "approval_status" text DEFAULT 'pending'::text NOT NULL,
  "archived_at" timestamp with time zone,
  "is_active" boolean DEFAULT false NOT NULL,
  "latitude" double precision NOT NULL,
  "longitude" double precision NOT NULL,
  "opening_time" text DEFAULT '00:00'::text,
  "closing_time" text DEFAULT '23:59'::text,
  "availability_override_until" timestamp with time zone,
  "availability_revision" bigint DEFAULT 0 NOT NULL
);
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_category_check" CHECK (((category IS NULL) OR (length(category) <= 80)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_customizations_check" CHECK (((jsonb_typeof(customizations) = 'array'::text) AND (octet_length((customizations)::text) <= 16384)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_description_check" CHECK (((description IS NULL) OR (length(description) <= 1000)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_id_check" CHECK ((id ~ '^stg-test-item-[a-z0-9-]{2,80}$'::text));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_image_url_check" CHECK (((image_url IS NULL) OR (length(image_url) <= 2048)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_name_check" CHECK (((length(btrim(name)) >= 2) AND (length(btrim(name)) <= 120)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_pkey" PRIMARY KEY (id);
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_popularity_score_check" CHECK (((popularity_score >= 0) AND (popularity_score <= 1000000)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_price_check" CHECK (((price >= (0)::numeric) AND (price <= 9999.99)));
ALTER TABLE public."orders" ADD CONSTRAINT "l3_n8o_pickup_managed_shape" CHECK (((create_intent_hash IS NULL) OR ((delivery_type = 'collection'::text) AND (user_id IS NOT NULL) AND (length(btrim(user_id)) > 0) AND (idempotency_key IS NOT NULL) AND (length(btrim(idempotency_key)) > 0) AND (status IS NOT NULL) AND (payment_status IS NOT NULL) AND (revision IS NOT NULL) AND (rider_id IS NULL) AND (lat IS NULL) AND (lng IS NULL) AND (delivery_status = 'none'::text) AND (payment_method = ANY (ARRAY['cash'::text, 'card_machine'::text])) AND (price IS NOT NULL) AND (service_fee IS NOT NULL) AND (total_price = (price + service_fee)) AND (COALESCE(delivery_fee, (0)::numeric) = (0)::numeric) AND (COALESCE(discount_amount, (0)::numeric) = (0)::numeric) AND (COALESCE(tip_amount, (0)::numeric) = (0)::numeric) AND (items IS NOT NULL) AND (jsonb_array_length(items) > 0))));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_create_intent_hash_check" CHECK (((create_intent_hash IS NULL) OR (create_intent_hash ~ '^[a-f0-9]{64}$'::text)));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_delivery_status_check" CHECK (((delivery_status IS NULL) OR (delivery_status = 'none'::text)));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_delivery_type_check" CHECK (((delivery_type IS NULL) OR (delivery_type = 'collection'::text)));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_idempotency_key_key" UNIQUE (idempotency_key);
ALTER TABLE public."orders" ADD CONSTRAINT "orders_items_check" CHECK (((items IS NULL) OR (jsonb_typeof(items) = 'array'::text)));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_payment_method_check" CHECK (((payment_method IS NULL) OR (payment_method = ANY (ARRAY['cash'::text, 'card_machine'::text]))));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_payment_status_check" CHECK (((payment_status IS NULL) OR (payment_status = ANY (ARRAY['unpaid'::text, 'paid'::text]))));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_pkey" PRIMARY KEY (id);
ALTER TABLE public."orders" ADD CONSTRAINT "orders_price_check" CHECK (((price IS NULL) OR ((price >= (0)::numeric) AND (price = round(price, 2)))));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_revision_check" CHECK (((revision IS NULL) OR (revision >= 0)));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_status_check" CHECK (((status IS NULL) OR (status = ANY (ARRAY['pending'::text, 'preparing'::text, 'ready_for_pickup'::text, 'collected'::text, 'cancelled'::text]))));
ALTER TABLE public."orders" ADD CONSTRAINT "orders_total_price_check" CHECK (((total_price >= (0)::numeric) AND (total_price = round(total_price, 2))));
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_actor_uid_check" CHECK ((length(btrim(actor_uid)) > 0));
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_command_hash_check" CHECK ((command_hash ~ '^[a-f0-9]{64}$'::text));
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_details_check" CHECK ((jsonb_typeof(details) = 'object'::text));
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_kind_check" CHECK ((kind = ANY (ARRAY['created'::text, 'accepted'::text, 'ready'::text, 'merchant_rejected'::text, 'customer_cancelled'::text, 'payment_confirmed'::text, 'collected'::text])));
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_order_id_command_id_key" UNIQUE (order_id, command_id);
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_order_id_kind_key" UNIQUE (order_id, kind);
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_order_id_revision_key" UNIQUE (order_id, revision);
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_pkey" PRIMARY KEY (id);
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_revision_check" CHECK ((revision >= 0));
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_attempts_check" CHECK (((attempts >= 0) AND (attempts <= 5)));
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_event_id_subscription_id_key" UNIQUE (event_id, subscription_id);
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_pkey" PRIMARY KEY (id);
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_state_check" CHECK ((state = ANY (ARRAY['pending'::text, 'sending'::text, 'sent'::text, 'abandoned'::text])));
ALTER TABLE public."pickup_push_subscriptions" ADD CONSTRAINT "pickup_push_subscriptions_fcm_length" CHECK (((fcm_token IS NULL) OR ((length(fcm_token) >= 20) AND (length(fcm_token) <= 4096))));
ALTER TABLE public."pickup_push_subscriptions" ADD CONSTRAINT "pickup_push_subscriptions_fcm_token_key" UNIQUE (fcm_token);
ALTER TABLE public."pickup_push_subscriptions" ADD CONSTRAINT "pickup_push_subscriptions_pkey" PRIMARY KEY (id);
ALTER TABLE public."pickup_push_subscriptions" ADD CONSTRAINT "pickup_push_subscriptions_user_id_check" CHECK (((length(btrim(user_id)) > 0) AND (length(user_id) <= 256)));
ALTER TABLE public."pickup_push_subscriptions" ADD CONSTRAINT "pickup_push_subscriptions_user_installation_unique" UNIQUE (user_id, installation_id);
ALTER TABLE public."shops" ADD CONSTRAINT "r52k_schedule_pair" CHECK (((opening_time IS NULL) = (closing_time IS NULL)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_approval_status_check" CHECK ((approval_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'suspended'::text])));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_availability_override_until_check" CHECK (((availability_override_until IS NULL) OR isfinite(availability_override_until)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_availability_revision_check" CHECK ((availability_revision >= 0));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_category_check" CHECK (((length(category) >= 2) AND (length(category) <= 80)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_closing_time_check" CHECK (((closing_time IS NULL) OR (closing_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'::text)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_description_check" CHECK (((description IS NULL) OR (length(description) <= 1000)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_id_check" CHECK ((id ~ '^stg-test-shop-[a-z0-9-]{2,80}$'::text));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_latitude_check" CHECK (((latitude >= ('-90'::integer)::double precision) AND (latitude <= (90)::double precision)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_location_check" CHECK (((length(location) >= 3) AND (length(location) <= 240)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_logo_url_check" CHECK (((logo_url IS NULL) OR (length(logo_url) <= 2048)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_longitude_check" CHECK (((longitude >= ('-180'::integer)::double precision) AND (longitude <= (180)::double precision)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_name_check" CHECK (((name ~~ 'STAGING TEST %'::text) AND ((length(name) >= 15) AND (length(name) <= 120))));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_opening_time_check" CHECK (((opening_time IS NULL) OR (opening_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'::text)));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_owner_id_check" CHECK ((owner_id ~ '^stg-test-owner-[a-z0-9-]{2,80}$'::text));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_pkey" PRIMARY KEY (id);
ALTER TABLE public."shops" ADD CONSTRAINT "shops_rating_check" CHECK (((rating IS NULL) OR ((rating >= (0)::numeric) AND (rating <= (5)::numeric))));
ALTER TABLE public."shops" ADD CONSTRAINT "shops_story_check" CHECK (((story IS NULL) OR (length(story) <= 1000)));
ALTER TABLE public."menu_items" ADD CONSTRAINT "menu_items_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE public."orders" ADD CONSTRAINT "orders_shop_id_fkey" FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE RESTRICT;
ALTER TABLE public."pickup_order_events" ADD CONSTRAINT "pickup_order_events_order_id_fkey" FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT;
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_event_id_fkey" FOREIGN KEY (event_id) REFERENCES pickup_order_events(id) ON DELETE RESTRICT;
ALTER TABLE public."pickup_push_outbox" ADD CONSTRAINT "pickup_push_outbox_subscription_id_fkey" FOREIGN KEY (subscription_id) REFERENCES pickup_push_subscriptions(id) ON DELETE RESTRICT;
CREATE INDEX l3_n8o_push_due ON public.pickup_push_outbox USING btree (next_attempt_at, id) WHERE (state = ANY (ARRAY['pending'::text, 'sending'::text]));
CREATE INDEX l3_n8o_outbox_subscription_idx ON public.pickup_push_outbox USING btree (subscription_id);
CREATE INDEX l3_n8o_ready_inbox ON public.pickup_order_events USING btree (recipient_uid, occurred_at DESC, id DESC) WHERE (kind = 'ready'::text);
CREATE INDEX l3_n8o_orders_user_recent ON public.orders USING btree (user_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX l3_n8o_single_cancel ON public.pickup_order_events USING btree (order_id) WHERE (kind = ANY (ARRAY['merchant_rejected'::text, 'customer_cancelled'::text]));
CREATE INDEX r52k_menu_shop_idx ON public.menu_items USING btree (shop_id);
CREATE INDEX l3_n8o_orders_shop_recent ON public.orders USING btree (shop_id, created_at DESC, id DESC);
CREATE INDEX r52k_shops_public_idx ON public.shops USING btree (approval_status, archived_at);
ALTER TABLE public."menu_items" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."menu_items" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public."orders" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."orders" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public."pickup_order_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pickup_order_events" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public."pickup_push_outbox" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pickup_push_outbox" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public."pickup_push_subscriptions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pickup_push_subscriptions" FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public."shops" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."shops" FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON TABLE public."menu_items" TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public."orders" TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public."pickup_order_events" TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public."pickup_push_outbox" TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE public."pickup_push_subscriptions" TO service_role;
GRANT SELECT ON TABLE public."shops" TO service_role;
CREATE OR REPLACE FUNCTION public.l3_n8o_staging_pickup_writes_disabled()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'L3_N8O_STAGING_PICKUP_WRITES_DISABLED';
end;
$function$
;
CREATE OR REPLACE FUNCTION public.shop_availability_revision_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  IF NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.opening_time IS DISTINCT FROM OLD.opening_time
     OR NEW.closing_time IS DISTINCT FROM OLD.closing_time
     OR NEW.availability_override_until IS DISTINCT FROM OLD.availability_override_until THEN
    NEW.availability_revision := OLD.availability_revision + 1;
  ELSE
    NEW.availability_revision := OLD.availability_revision;
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.shop_schedule_open(p_open text, p_close text, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE STRICT
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT CASE
    WHEN p_open !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      OR p_close !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN false
    WHEN p_open = p_close THEN false
    WHEN p_open < p_close THEN
      to_char(p_at AT TIME ZONE 'Africa/Johannesburg', 'HH24:MI') >= p_open
      AND to_char(p_at AT TIME ZONE 'Africa/Johannesburg', 'HH24:MI') < p_close
    ELSE
      to_char(p_at AT TIME ZONE 'Africa/Johannesburg', 'HH24:MI') >= p_open
      OR to_char(p_at AT TIME ZONE 'Africa/Johannesburg', 'HH24:MI') < p_close
  END;
$function$
;
CREATE OR REPLACE FUNCTION public.shop_effective_open(p_shop shops, p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT coalesce(p_shop.is_active,false)
    AND p_shop.approval_status = 'approved'
    AND p_shop.archived_at IS NULL
    AND (
      coalesce(public.shop_schedule_open(p_shop.opening_time,p_shop.closing_time,p_at),false)
      OR coalesce(p_shop.availability_override_until > p_at,false)
    );
$function$
;
REVOKE ALL ON FUNCTION public.l3_n8o_staging_pickup_writes_disabled(),public.shop_schedule_open(text,text,timestamptz),public.shop_effective_open(public.shops,timestamptz),public.shop_availability_revision_guard() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.shop_schedule_open(text,text,timestamptz),public.shop_effective_open(public.shops,timestamptz) TO service_role;
CREATE TRIGGER shops_availability_revision BEFORE UPDATE ON public.shops FOR EACH ROW EXECUTE FUNCTION shop_availability_revision_guard();
CREATE VIEW public.shops_with_availability WITH (security_invoker=true) AS  SELECT id,
    name,
    description,
    story,
    location,
    category,
    logo_url,
    rating,
    approval_status,
    archived_at,
    opening_time,
    closing_time,
    is_active,
    latitude,
    longitude,
    latitude AS lat,
    longitude AS lng,
    availability_override_until,
    availability_revision,
    shop_effective_open(s.*, statement_timestamp()) AS effective_is_active
   FROM shops s;
REVOKE ALL ON public.shops_with_availability FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.shops_with_availability TO service_role;
COMMIT;
