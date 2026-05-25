-- Extend enums
ALTER TYPE public.product_type ADD VALUE IF NOT EXISTS 'kid_tshirt';
ALTER TYPE public.product_size ADD VALUE IF NOT EXISTS '1-2';
ALTER TYPE public.product_size ADD VALUE IF NOT EXISTS '3-4';
ALTER TYPE public.product_size ADD VALUE IF NOT EXISTS '5-6';
ALTER TYPE public.product_size ADD VALUE IF NOT EXISTS '7-8';
ALTER TYPE public.product_size ADD VALUE IF NOT EXISTS '9-11';
ALTER TYPE public.product_color ADD VALUE IF NOT EXISTS 'none';