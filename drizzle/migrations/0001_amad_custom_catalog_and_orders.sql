CREATE TABLE public.amad_product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_type text NOT NULL CHECK (product_type IN ('crewneck_sweatshirt', 'hooded_sweatshirt', 'polo', 'tshirt', 'pin')),
  color text NOT NULL CHECK (length(btrim(color)) > 0),
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_type, color)
);
GRANT SELECT ON public.amad_product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.amad_product_variants TO authenticated;
GRANT ALL ON public.amad_product_variants TO service_role;
ALTER TABLE public.amad_product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY amad_variants_public_read ON public.amad_product_variants FOR SELECT TO public USING (is_active = true);
CREATE POLICY amad_variants_admin_manage ON public.amad_product_variants FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE UNIQUE INDEX amad_product_variants_color_normalized_idx ON public.amad_product_variants (product_type, lower(btrim(color)));

CREATE TABLE public.amad_product_prices (
  product_type text PRIMARY KEY CHECK (product_type IN ('crewneck_sweatshirt', 'hooded_sweatshirt', 'polo', 'tshirt', 'pin')),
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.amad_product_prices TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.amad_product_prices TO authenticated;
GRANT ALL ON public.amad_product_prices TO service_role;
ALTER TABLE public.amad_product_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY amad_prices_public_read ON public.amad_product_prices FOR SELECT TO public USING (true);
CREATE POLICY amad_prices_staff_manage ON public.amad_product_prices FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'supervisor'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'supervisor'::public.app_role));

CREATE TABLE public.amad_city_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  product_type text NOT NULL CHECK (product_type IN ('crewneck_sweatshirt', 'hooded_sweatshirt', 'polo', 'tshirt', 'pin')),
  color text NOT NULL,
  size text NOT NULL CHECK ((product_type = 'pin' AND size = 'unique') OR (product_type <> 'pin' AND size IN ('S', 'M', 'L', 'XL', 'XXL'))),
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city_id, product_type, color, size),
  FOREIGN KEY (product_type, color) REFERENCES public.amad_product_variants(product_type, color) ON UPDATE CASCADE ON DELETE RESTRICT
);
GRANT SELECT ON public.amad_city_stock TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.amad_city_stock TO authenticated;
GRANT ALL ON public.amad_city_stock TO service_role;
ALTER TABLE public.amad_city_stock ENABLE ROW LEVEL SECURITY;
CREATE POLICY amad_stock_public_read ON public.amad_city_stock FOR SELECT TO public USING (true);
CREATE POLICY amad_stock_staff_manage ON public.amad_city_stock FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'supervisor'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'supervisor'::public.app_role));
CREATE INDEX amad_city_stock_variant_idx ON public.amad_city_stock (product_type, color, size);

CREATE OR REPLACE FUNCTION public.amad_can_manage_city(_city_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'supervisor'::public.app_role)
    OR (public.has_role(auth.uid(), 'vendor'::public.app_role) AND public.vendor_has_city(auth.uid(), _city_id))
  );
$function$;
REVOKE ALL ON FUNCTION public.amad_can_manage_city(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.amad_can_manage_city(uuid) TO authenticated;

CREATE TABLE public.amad_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'delivered', 'cancelled')),
  total numeric NOT NULL DEFAULT 0,
  is_preorder boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.amad_orders TO authenticated;
GRANT ALL ON public.amad_orders TO service_role;
ALTER TABLE public.amad_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY amad_orders_staff_read ON public.amad_orders FOR SELECT TO authenticated USING (public.amad_can_manage_city(city_id));

CREATE TABLE public.amad_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.amad_orders(id) ON DELETE CASCADE,
  product_type text NOT NULL CHECK (product_type IN ('crewneck_sweatshirt', 'hooded_sweatshirt', 'polo', 'tshirt', 'pin')),
  color text NOT NULL,
  size text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric NOT NULL CHECK (unit_price >= 0),
  stock_sources jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.amad_order_items TO authenticated;
GRANT ALL ON public.amad_order_items TO service_role;
ALTER TABLE public.amad_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY amad_order_items_staff_read ON public.amad_order_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.amad_orders o WHERE o.id = amad_order_items.order_id AND public.amad_can_manage_city(o.city_id)));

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
    IF NOT ((_product_type = 'pin' AND _size = 'unique') OR (_product_type <> 'pin' AND _size IN ('S', 'M', 'L', 'XL', 'XXL'))) THEN RAISE EXCEPTION 'Taille invalide'; END IF;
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

CREATE OR REPLACE FUNCTION public.amad_confirm_preorder(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _ord public.amad_orders%ROWTYPE;
  _item record;
  _remaining integer;
  _take integer;
  _sources jsonb;
  _stock record;
BEGIN
  SELECT * INTO _ord FROM public.amad_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT _ord.is_preorder OR _ord.status <> 'pending' THEN RAISE EXCEPTION 'Pré-commande non valide'; END IF;
  IF NOT public.amad_can_manage_city(_ord.city_id) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  FOR _item IN SELECT * FROM public.amad_order_items WHERE order_id = _order_id LOOP
    _remaining := _item.quantity;
    _sources := '{}'::jsonb;
    FOR _stock IN SELECT s.id, s.city_id, s.quantity FROM public.amad_city_stock s WHERE s.product_type = _item.product_type AND s.color = _item.color AND s.size = _item.size AND s.quantity > 0 ORDER BY CASE WHEN s.city_id = _ord.city_id THEN 0 ELSE 1 END, s.city_id FOR UPDATE LOOP
      EXIT WHEN _remaining <= 0;
      _take := LEAST(_remaining, _stock.quantity);
      UPDATE public.amad_city_stock SET quantity = quantity - _take, updated_at = now() WHERE id = _stock.id;
      _sources := _sources || jsonb_build_object(_stock.city_id::text, _take);
      _remaining := _remaining - _take;
    END LOOP;
    IF _remaining > 0 THEN RAISE EXCEPTION 'Stock insuffisant pour % % %', _item.product_type, _item.color, _item.size; END IF;
    UPDATE public.amad_order_items SET stock_sources = _sources WHERE id = _item.id;
  END LOOP;
  UPDATE public.amad_orders SET is_preorder = false, updated_at = now() WHERE id = _order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.amad_mark_paid(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _ord public.amad_orders%ROWTYPE;
BEGIN
  SELECT * INTO _ord FROM public.amad_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT public.amad_can_manage_city(_ord.city_id) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  IF _ord.is_preorder OR _ord.status <> 'pending' THEN RAISE EXCEPTION 'Cette commande ne peut pas être marquée payée'; END IF;
  UPDATE public.amad_orders SET status = 'paid', updated_at = now() WHERE id = _order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.amad_mark_delivered(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE _ord public.amad_orders%ROWTYPE;
BEGIN
  SELECT * INTO _ord FROM public.amad_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT public.amad_can_manage_city(_ord.city_id) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  IF _ord.status <> 'paid' THEN RAISE EXCEPTION 'La commande doit être payée avant livraison'; END IF;
  UPDATE public.amad_orders SET status = 'delivered', updated_at = now() WHERE id = _order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.amad_cancel_order(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _ord public.amad_orders%ROWTYPE;
  _item record;
  _source record;
BEGIN
  SELECT * INTO _ord FROM public.amad_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT public.amad_can_manage_city(_ord.city_id) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  IF _ord.status <> 'pending' THEN RAISE EXCEPTION 'Seules les commandes en attente peuvent être annulées'; END IF;
  IF NOT _ord.is_preorder THEN
    FOR _item IN SELECT * FROM public.amad_order_items WHERE order_id = _order_id LOOP
      FOR _source IN SELECT key, value FROM jsonb_each_text(_item.stock_sources) LOOP
        INSERT INTO public.amad_city_stock(city_id, product_type, color, size, quantity) VALUES (_source.key::uuid, _item.product_type, _item.color, _item.size, _source.value::integer)
        ON CONFLICT (city_id, product_type, color, size) DO UPDATE SET quantity = public.amad_city_stock.quantity + EXCLUDED.quantity, updated_at = now();
      END LOOP;
    END LOOP;
  END IF;
  UPDATE public.amad_orders SET status = 'cancelled', updated_at = now() WHERE id = _order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.amad_confirm_preorder(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.amad_mark_paid(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.amad_mark_delivered(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.amad_cancel_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.amad_confirm_preorder(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.amad_mark_paid(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.amad_mark_delivered(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.amad_cancel_order(uuid) TO authenticated;