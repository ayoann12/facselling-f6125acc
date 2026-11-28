CREATE TABLE IF NOT EXISTS public.amad_settings (
  setting_key text PRIMARY KEY CHECK (length(btrim(setting_key)) > 0),
  is_enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.amad_settings (setting_key, is_enabled)
VALUES ('preorders_enabled', false)
ON CONFLICT (setting_key) DO NOTHING;

GRANT SELECT ON public.amad_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.amad_settings TO authenticated;
GRANT ALL ON public.amad_settings TO service_role;

ALTER TABLE public.amad_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS amad_settings_public_read ON public.amad_settings;
CREATE POLICY amad_settings_public_read
  ON public.amad_settings FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS amad_settings_admin_insert ON public.amad_settings;
CREATE POLICY amad_settings_admin_insert
  ON public.amad_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS amad_settings_admin_update ON public.amad_settings;
CREATE POLICY amad_settings_admin_update
  ON public.amad_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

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
    IF NOT ((_product_type = 'pin' AND _size = 'unique') OR (_product_type <> 'pin' AND _size IN ('S', 'M', 'L', 'XL', 'XXL'))) THEN RAISE EXCEPTION 'Taille invalide'; END IF;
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
