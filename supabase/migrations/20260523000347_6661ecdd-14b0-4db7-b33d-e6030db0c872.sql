-- Remove image from prices (image now depends on type+color)
ALTER TABLE public.product_prices DROP COLUMN IF EXISTS image_url;

-- Replace existing product_images table with one keyed by (type, color)
DROP TABLE IF EXISTS public.product_images;
CREATE TABLE public.product_images (
  type public.product_type NOT NULL,
  color public.product_color NOT NULL,
  image_url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (type, color)
);

-- Seed one row for every (type, color) so the supervisor UI shows all slots
INSERT INTO public.product_images (type, color)
SELECT t::public.product_type, c::public.product_color
FROM unnest(ARRAY['polo','tshirt']) t
CROSS JOIN unnest(ARRAY['white','black','yellow','blue']) c
ON CONFLICT DO NOTHING;

ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY images_read_all ON public.product_images
  FOR SELECT TO public USING (true);

CREATE POLICY images_super_all ON public.product_images
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'supervisor'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'supervisor'));

CREATE TRIGGER product_images_touch
  BEFORE UPDATE ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();