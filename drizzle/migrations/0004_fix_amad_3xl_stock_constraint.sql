ALTER TABLE public.amad_city_stock
  DROP CONSTRAINT IF EXISTS amad_city_stock_check;

ALTER TABLE public.amad_city_stock
  DROP CONSTRAINT IF EXISTS amad_city_stock_size_check;

ALTER TABLE public.amad_city_stock
  ADD CONSTRAINT amad_city_stock_check
  CHECK (
    (product_type = 'pin' AND size = 'unique')
    OR (product_type <> 'pin' AND size IN ('S', 'M', 'L', 'XL', 'XXL', '3XL'))
  );
