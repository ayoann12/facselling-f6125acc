
ALTER TABLE public.order_items ADD COLUMN stock_sources JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Place an order with atomic stock decrement
CREATE OR REPLACE FUNCTION public.place_order(
  _customer_name TEXT,
  _city_id UUID,
  _items JSONB  -- array of {type, color, size, quantity}
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _order_id UUID;
  _item JSONB;
  _t product_type;
  _c product_color;
  _s product_size;
  _q INTEGER;
  _remaining INTEGER;
  _take INTEGER;
  _local_qty INTEGER;
  _row RECORD;
  _sources JSONB;
  _price NUMERIC;
  _total NUMERIC := 0;
BEGIN
  IF _customer_name IS NULL OR length(trim(_customer_name)) = 0 THEN
    RAISE EXCEPTION 'Nom requis';
  END IF;
  IF jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Panier vide';
  END IF;

  -- Validate stock globally first
  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _t := (_item->>'type')::product_type;
    _c := (_item->>'color')::product_color;
    _s := (_item->>'size')::product_size;
    _q := (_item->>'quantity')::int;
    IF _q <= 0 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
    SELECT COALESCE(SUM(quantity), 0) INTO _remaining FROM public.city_stock
      WHERE type = _t AND color = _c AND size = _s;
    IF _remaining < _q THEN
      RAISE EXCEPTION 'Stock insuffisant pour % % %', _t, _c, _s;
    END IF;
  END LOOP;

  INSERT INTO public.orders(customer_name, city_id, status, total)
    VALUES(trim(_customer_name), _city_id, 'pending', 0)
    RETURNING id INTO _order_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _t := (_item->>'type')::product_type;
    _c := (_item->>'color')::product_color;
    _s := (_item->>'size')::product_size;
    _q := (_item->>'quantity')::int;
    _sources := '{}'::jsonb;
    _local_qty := 0;

    -- Take from order's city first
    SELECT quantity INTO _local_qty FROM public.city_stock
      WHERE city_id = _city_id AND type = _t AND color = _c AND size = _s
      FOR UPDATE;
    _local_qty := COALESCE(_local_qty, 0);
    IF _local_qty > 0 THEN
      _take := LEAST(_local_qty, _q);
      UPDATE public.city_stock SET quantity = quantity - _take
        WHERE city_id = _city_id AND type = _t AND color = _c AND size = _s;
      _sources := _sources || jsonb_build_object(_city_id::text, _take);
      _q := _q - _take;
    END IF;

    -- Take rest from other cities
    IF _q > 0 THEN
      FOR _row IN
        SELECT city_id, quantity FROM public.city_stock
          WHERE type = _t AND color = _c AND size = _s
            AND city_id <> _city_id AND quantity > 0
          ORDER BY quantity DESC
          FOR UPDATE
      LOOP
        EXIT WHEN _q <= 0;
        _take := LEAST(_row.quantity, _q);
        UPDATE public.city_stock SET quantity = quantity - _take
          WHERE city_id = _row.city_id AND type = _t AND color = _c AND size = _s;
        _sources := _sources || jsonb_build_object(_row.city_id::text, _take);
        _q := _q - _take;
      END LOOP;
    END IF;

    IF _q > 0 THEN
      RAISE EXCEPTION 'Stock insuffisant (race) pour % % %', _t, _c, _s;
    END IF;

    SELECT price INTO _price FROM public.product_prices WHERE type = _t;
    INSERT INTO public.order_items(order_id, type, color, size, quantity, unit_price, stock_sources)
      VALUES(_order_id, _t, _c, _s, (_item->>'quantity')::int, _price, _sources);
    _total := _total + _price * (_item->>'quantity')::int;
  END LOOP;

  UPDATE public.orders SET total = _total WHERE id = _order_id;
  RETURN _order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order(TEXT, UUID, JSONB) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(TEXT, UUID, JSONB) TO anon, authenticated;

-- Cancel order: restore stock to source cities
CREATE OR REPLACE FUNCTION public.cancel_order(_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _ord RECORD;
  _it RECORD;
  _key TEXT;
  _val INTEGER;
BEGIN
  SELECT * INTO _ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF _ord IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF _ord.status = 'cancelled' THEN RETURN; END IF;
  IF _ord.status = 'paid' OR _ord.status = 'delivered' THEN
    RAISE EXCEPTION 'Impossible d''annuler une commande payée ou livrée';
  END IF;

  -- Authorization
  IF NOT (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'supervisor')
    OR (public.has_role(auth.uid(), 'vendor') AND public.vendor_has_city(auth.uid(), _ord.city_id))
  ) THEN
    RAISE EXCEPTION 'Non autorisé';
  END IF;

  FOR _it IN SELECT * FROM public.order_items WHERE order_id = _order_id LOOP
    FOR _key, _val IN SELECT * FROM jsonb_each_text(_it.stock_sources) LOOP
      INSERT INTO public.city_stock(city_id, type, color, size, quantity)
      VALUES(_key::uuid, _it.type, _it.color, _it.size, _val::int)
      ON CONFLICT (city_id, type, color, size)
      DO UPDATE SET quantity = public.city_stock.quantity + EXCLUDED.quantity;
    END LOOP;
  END LOOP;

  UPDATE public.orders SET status = 'cancelled' WHERE id = _order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order(UUID) FROM public;
GRANT EXECUTE ON FUNCTION public.cancel_order(UUID) TO authenticated;

-- Mark as paid
CREATE OR REPLACE FUNCTION public.mark_paid(_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _ord RECORD;
BEGIN
  SELECT * INTO _ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF _ord IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF _ord.status <> 'pending' THEN RAISE EXCEPTION 'Seules les commandes en attente peuvent être payées'; END IF;
  IF NOT (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'supervisor')
    OR (public.has_role(auth.uid(), 'vendor') AND public.vendor_has_city(auth.uid(), _ord.city_id))
  ) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  UPDATE public.orders SET status = 'paid' WHERE id = _order_id;
END;
$$;

-- Mark as delivered (must be paid)
CREATE OR REPLACE FUNCTION public.mark_delivered(_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _ord RECORD;
BEGIN
  SELECT * INTO _ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF _ord IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF _ord.status <> 'paid' THEN RAISE EXCEPTION 'La commande doit être payée avant livraison'; END IF;
  IF NOT (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'supervisor')
    OR (public.has_role(auth.uid(), 'vendor') AND public.vendor_has_city(auth.uid(), _ord.city_id))
  ) THEN RAISE EXCEPTION 'Non autorisé'; END IF;
  UPDATE public.orders SET status = 'delivered' WHERE id = _order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_paid(UUID) FROM public;
REVOKE ALL ON FUNCTION public.mark_delivered(UUID) FROM public;
GRANT EXECUTE ON FUNCTION public.mark_paid(UUID), public.mark_delivered(UUID) TO authenticated;
