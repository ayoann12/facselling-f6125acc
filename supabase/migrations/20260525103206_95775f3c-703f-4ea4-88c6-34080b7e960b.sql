
-- Nettoyer les données obsolètes
DELETE FROM public.order_items WHERE size IN ('XS', 'XXXL');

-- Supprimer les commandes devenues vides
DELETE FROM public.orders WHERE id NOT IN (SELECT order_id FROM public.order_items);

-- Supprimer le stock obsolète
DELETE FROM public.city_stock WHERE size IN ('XS', 'XXXL');

-- Créer le nouvel enum temporaire
CREATE TYPE public.product_size_new AS ENUM ('S', 'M', 'L', 'XL', 'XXL');

-- Migrer les colonnes vers le nouvel enum
ALTER TABLE public.city_stock ALTER COLUMN size TYPE public.product_size_new USING size::text::product_size_new;
ALTER TABLE public.order_items ALTER COLUMN size TYPE public.product_size_new USING size::text::product_size_new;

-- Supprimer l'ancien enum
DROP TYPE public.product_size;

-- Renommer le nouvel enum
ALTER TYPE public.product_size_new RENAME TO product_size;
