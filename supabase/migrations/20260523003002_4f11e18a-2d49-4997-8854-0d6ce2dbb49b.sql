
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_preorder boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS orders_is_preorder_idx ON public.orders(is_preorder);

-- Place a pre-order: no stock deduction, stock_sources stays empty
CREATE OR REPLACE FUNCTION public.place_preorder(_customer_name text, _city_id uuid, _items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _order_id UUID;
  _item JSONB;
  _t product_type;
  _c product_color;
  _s product_size;
  _q INTEGER;
  _price NUMERIC;
  _total NUMERIC := 0;
BEGIN
  IF _customer_name IS NULL OR length(trim(_customer_name)) = 0 THEN
    RAISE EXCEPTION 'Nom requis';
  END IF;
  IF jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'Panier vide';
  END IF;

  INSERT INTO public.orders(customer_name, city_id, status, total, is_preorder)
    VALUES(trim(_customer_name), _city_id, 'pending', 0, true)
    RETURNING id INTO _order_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    _t := (_item->>'type')::product_type;
    _c := (_item->>'color')::product_color;
    _s := (_item->>'size')::product_size;
    _q := (_item->>'quantity')::int;
    IF _q <= 0 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
    SELECT price INTO _price FROM public.product_prices WHERE type = _t;
    INSERT INTO public.order_items(order_id, type, color, size, quantity, unit_price, stock_sources)
      VALUES(_order_id, _t, _c, _s, _q, COALESCE(_price, 0), '{}'::jsonb);
    _total := _total + COALESCE(_price, 0) * _q;
  END LOOP;

  UPDATE public.orders SET total = _total WHERE id = _order_id;
  RETURN _order_id;
END;
$function$;

-- Confirm a pre-order: try to allocate from city stock first, then global; on success flip flag
CREATE OR REPLACE FUNCTION public.confirm_preorder(_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _ord RECORD;
  _it RECORD;
  _q INTEGER;
  _local_qty INTEGER;
  _take INTEGER;
  _row RECORD;
  _sources JSONB;
BEGIN
  SELECT * INTO _ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF _ord IS NULL THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF NOT _ord.is_preorder THEN RAISE EXCEPTION 'Cette commande n''est pas une pré-commande'; END IF;
  IF _ord.status <> 'pending' THEN RAISE EXCEPTION 'Pré-commande non valide'; END IF;

  IF NOT (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'supervisor')
    OR (public.has_role(auth.uid(), 'vendor') AND public.vendor_has_city(auth.uid(), _ord.city_id))
  ) THEN RAISE EXCEPTION 'Non autorisé'; END IF;

  FOR _it IN SELECT * FROM public.order_items WHERE order_id = _order_id LOOP
    _q := _it.quantity;
    _sources := '{}'::jsonb;

    SELECT quantity INTO _local_qty FROM public.city_stock
      WHERE city_id = _ord.city_id AND type = _it.type AND color = _it.color AND size = _it.size
      FOR UPDATE;
    _local_qty := COALESCE(_local_qty, 0);
    IF _local_qty > 0 THEN
      _take := LEAST(_local_qty, _q);
      UPDATE public.city_stock SET quantity = quantity - _take
        WHERE city_id = _ord.city_id AND type = _it.type AND color = _it.color AND size = _it.size;
      _sources := _sources || jsonb_build_object(_ord.city_id::text, _take);
      _q := _q - _take;
    END IF;

    IF _q > 0 THEN
      FOR _row IN
        SELECT city_id, quantity FROM public.city_stock
          WHERE type = _it.type AND color = _it.color AND size = _it.size
            AND city_id <> _ord.city_id AND quantity > 0
          ORDER BY quantity DESC
          FOR UPDATE
      LOOP
        EXIT WHEN _q <= 0;
        _take := LEAST(_row.quantity, _q);
        UPDATE public.city_stock SET quantity = quantity - _take
          WHERE city_id = _row.city_id AND type = _it.type AND color = _it.color AND size = _it.size;
        _sources := _sources || jsonb_build_object(_row.city_id::text, _take);
        _q := _q - _take;
      END LOOP;
    END IF;

    IF _q > 0 THEN
      RAISE EXCEPTION 'Stock insuffisant pour % % % (manque %)', _it.type, _it.color, _it.size, _q;
    END IF;

    UPDATE public.order_items SET stock_sources = _sources WHERE id = _it.id;
  END LOOP;

  UPDATE public.orders SET is_preorder = false WHERE id = _order_id;
END;
$function$;
