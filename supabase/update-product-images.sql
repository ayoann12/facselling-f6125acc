-- Exemple de mise à jour des images dans Supabase
-- Exécutez ce SQL dans l'éditeur SQL Supabase

-- Mise à jour avec images locales (chemins publics)
UPDATE product_prices 
SET image_url = '/images/polo-classic.jpg'
WHERE type = 'polo_classic';

UPDATE product_prices 
SET image_url = '/images/tshirt-basic.jpg'
WHERE type = 'tshirt_basic';

UPDATE product_prices 
SET image_url = '/images/polo-premium.jpg'
WHERE type = 'polo_premium';

-- Ou avec des URLs externes (CDN, etc.)
-- UPDATE product_prices 
-- SET image_url = 'https://example.com/images/polo-classic.jpg'
-- WHERE type = 'polo_classic';

-- Vérifier les images configurées
SELECT type, price, image_url FROM product_prices ORDER BY type;
