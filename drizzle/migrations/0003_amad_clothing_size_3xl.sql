ALTER TABLE public.amad_city_stock
  DROP CONSTRAINT IF EXISTS amad_city_stock_size_check;

ALTER TABLE public.amad_city_stock
  ADD CONSTRAINT amad_city_stock_size_check
  CHECK (
    (product_type = 'pin' AND size = 'unique')
    OR (product_type <> 'pin' AND size IN ('S', 'M', 'L', 'XL', 'XXL', '3XL'))
  );

CREATE OR REPLACE FUNCTION public.amad_place_order(_customer_name text, _city_id uuid, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _order_id uuid;
  _item jsonb;
  _product_type text;
  _color text;
  _size text;
  _quantity integer;
  _remaining integer;
  _take integer;
  _price numeric;
  _total numeric := 0;
  _sources jsonb;
  _stock record;
BEGIN
  IF _customer_name IS NULL OR length(btrim(_customer_name)) = 0 OR length(btrim(_customer_name)) > 120 THEN RAISE EXCEPTION 'Nom requis ou trop long'; END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Panier vide'; END IF;
  INSERT INTO public.amad_orders(customer_name, city_id, status, total, is_preorder) VALUES (btrim(_customer_name), _city_id, 'pending', 0, false) RETURNING id INTO _order_id;
  FOR _item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    _product_type := lower(btrim(_item->>'type'));
    _color := btrim(_item->>'color');
    _size := btrim(_item->>'size');
    _quantity := nullif(_item->>'quantity', '')::integer;
    IF _quantity IS NULL OR _quantity <= 0 OR _quantity > 99 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
    IF NOT ((_product_type = 'pin' AND _size = 'unique') OR (_product_type <> 'pin' AND _size IN ('S', 'M', 'L', 'XL', 'XXL', '3XL'))) THEN RAISE EXCEPTION 'Taille invalide'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.amad_product_variants v WHERE v.product_type = _product_type AND v.color = _color AND v.is_active = true) THEN RAISE EXCEPTION 'Article indisponible'; END IF;
    SELECT p.price INTO _price FROM public.amad_product_prices p WHERE p.product_type = _product_type;
    _price := COALESCE(_price, 0);
    _remaining := _quantity;
    _sources := '{}'::jsonb;
    FOR _stock IN SELECT s.id, s.city_id, s.quantity FROM public.amad_city_stock s WHERE s.product_type = _product_type AND s.color = _color AND s.size = _size AND s.quantity > 0 ORDER BY CASE WHEN s.city_id = _city_id THEN 0 ELSE 1 END, s.city_id FOR UPDATE LOOP
      EXIT WHEN _remaining <= 0;
      _take := LEAST(_remaining, _stock.quantity);
      UPDATE public.amad_city_stock SET quantity = quantity - _take, updated_at = now() WHERE id = _stock.id;
      _sources := _sources || jsonb_build_object(_stock.city_id::text, _take);
      _remaining := _remaining - _take;
    END LOOP;
    IF _remaining > 0 THEN RAISE EXCEPTION 'Stock insuffisant pour % % %', _product_type, _color, _size; END IF;
    INSERT INTO public.amad_order_items(order_id, product_type, color, size, quantity, unit_price, stock_sources) VALUES (_order_id, _product_type, _color, _size, _quantity, _price, _sources);
    _total := _total + (_price * _quantity);
  END LOOP;
  UPDATE public.amad_orders SET total = _total, updated_at = now() WHERE id = _order_id;
  RETURN _order_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.amad_place_order(text, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.amad_place_order(text, uuid, jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.amad_place_preorder(_customer_name text, _city_id uuid, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _order_id uuid;
  _item jsonb;
  _product_type text;
  _color text;
  _size text;
  _quantity integer;
  _price numeric;
  _total numeric := 0;
BEGIN
  IF NOT COALESCE((SELECT s.is_enabled FROM public.amad_settings s WHERE s.setting_key = 'preorders_enabled'), false) THEN
    RAISE EXCEPTION 'Les précommandes sont temporairement désactivées';
  END IF;
  IF _customer_name IS NULL OR length(btrim(_customer_name)) = 0 OR length(btrim(_customer_name)) > 120 THEN RAISE EXCEPTION 'Nom requis ou trop long'; END IF;
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Panier vide'; END IF;
  INSERT INTO public.amad_orders(customer_name, city_id, status, total, is_preorder) VALUES (btrim(_customer_name), _city_id, 'pending', 0, true) RETURNING id INTO _order_id;
  FOR _item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    _product_type := lower(btrim(_item->>'type'));
    _color := btrim(_item->>'color');
    _size := btrim(_item->>'size');
    _quantity := nullif(_item->>'quantity', '')::integer;
    IF _quantity IS NULL OR _quantity <= 0 OR _quantity > 99 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
    IF NOT ((_product_type = 'pin' AND _size = 'unique') OR (_product_type <> 'pin' AND _size IN ('S', 'M', 'L', 'XL', 'XXL', '3XL'))) THEN RAISE EXCEPTION 'Taille invalide'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.amad_product_variants v WHERE v.product_type = _product_type AND v.color = _color AND v.is_active = true) THEN RAISE EXCEPTION 'Article indisponible'; END IF;
    SELECT p.price INTO _price FROM public.amad_product_prices p WHERE p.product_type = _product_type;
    _price := COALESCE(_price, 0);
    INSERT INTO public.amad_order_items(order_id, product_type, color, size, quantity, unit_price, stock_sources) VALUES (_order_id, _product_type, _color, _size, _quantity, _price, '{}'::jsonb);
    _total := _total + (_price * _quantity);
  END LOOP;
  UPDATE public.amad_orders SET total = _total, updated_at = now() WHERE id = _order_id;
  RETURN _order_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.amad_place_preorder(text, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.amad_place_preorder(text, uuid, jsonb) TO anon, authenticated;
