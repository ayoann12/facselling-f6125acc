DROP POLICY IF EXISTS orders_public_insert ON public.orders;
DROP POLICY IF EXISTS items_public_insert ON public.order_items;
GRANT EXECUTE ON FUNCTION public.place_order(text, uuid, jsonb) TO anon, authenticated;