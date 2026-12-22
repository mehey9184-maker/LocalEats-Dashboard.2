-- Review and validate against the production schema before deployment. Local fixture only for now.
BEGIN;
CREATE OR REPLACE FUNCTION public.merchant_save_menu_item(p_uid text, p_shop_id text, p_item_id text, p_item jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  shop public.shops;
  original public.menu_items;
  saved public.menu_items;
BEGIN
  SELECT * INTO shop FROM public.shops WHERE id::text = p_shop_id AND owner_id::text = p_uid AND archived_at IS NULL AND approval_status = 'approved' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_item_id IS NULL THEN
    saved := jsonb_populate_record(NULL::public.menu_items, p_item);
    INSERT INTO public.menu_items(shop_id,name,price,category,description,dietary_tags,stock_quantity,is_available,image_url,created_at)
      VALUES(shop.id,saved.name,saved.price,saved.category,saved.description,saved.dietary_tags,saved.stock_quantity,coalesce(saved.is_available,true),saved.image_url,now()) RETURNING * INTO saved;
  ELSE
    SELECT * INTO original FROM public.menu_items WHERE id::text = p_item_id AND shop_id = shop.id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
    saved := jsonb_populate_record(original,p_item);
    UPDATE public.menu_items SET name=saved.name,price=saved.price,category=saved.category,description=saved.description,dietary_tags=saved.dietary_tags,
      stock_quantity=saved.stock_quantity,is_available=saved.is_available,image_url=saved.image_url
      WHERE id=original.id AND shop_id=shop.id RETURNING * INTO saved;
  END IF;
  RETURN to_jsonb(saved);
END;
$$;
REVOKE ALL ON FUNCTION public.merchant_save_menu_item(text,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merchant_save_menu_item(text,text,text,jsonb) TO service_role;
COMMIT;
