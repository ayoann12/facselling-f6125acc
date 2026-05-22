# Setup des images pour les cartes d'articles - Résumé

## ✅ Ce qui a été fait

### 1. **Dossier images crééé**
   - Chemin : `public/images/`
   - Objectif : Stocker les images des produits
   - Accessibilité : URLs `/images/nom-du-fichier.ext`

### 2. **Fichiers de documentation créés**
   - `IMAGES_SETUP.md` - Guide complet d'installation
   - `setup-images.bat` - Script Windows de création du dossier
   - `images-config.json` - Configuration en JSON
   - `supabase/update-product-images.sql` - Exemples SQL

### 3. **Code actuel supporté**
   - Le composant `ProductCard` (src/routes/index.tsx) supporte déjà les images
   - Les images sont chargées en lazy-loading
   - Fallback sur un cercle coloré si pas d'image

## 🚀 Pour commencer

### Étape 1 : Créer le dossier
```bash
mkdir public/images
```
Ou sur Windows : lancez `setup-images.bat`

### Étape 2 : Ajouter vos images
Placez vos fichiers (JPEG/PNG) dans `public/images/`:
```
public/images/
├── polo-classic.jpg
├── tshirt-basic.jpg
└── polo-premium.jpg
```

### Étape 3 : Mettre à jour Supabase
Accédez à Supabase et mise à jour la table `product_prices` :

```sql
UPDATE product_prices 
SET image_url = '/images/polo-classic.jpg'
WHERE type = 'polo_classic';
```

Ou dans l'interface Supabase, éditez directement :
- `product_prices` table
- Colonne `image_url`
- Entrez `/images/nom-du-fichier.jpg`

### Étape 4 : Vérifier
1. Rechargez le site
2. Les images doivent s'afficher sur les cartes
3. Vérifiez dans F12 > Network que les images se chargent (status 200)

## 📁 Structure complète

```
facselling/
├── public/
│   ├── images/                    ← NOUVEAU : Dossier des images
│   │   ├── polo-classic.jpg       ← Ajoutez vos images ici
│   │   ├── tshirt-basic.jpg
│   │   └── polo-premium.jpg
│   └── favicon.ico
├── src/
│   ├── routes/
│   │   └── index.tsx              ← Utilise les images (ProductCard)
│   ├── components/
│   ├── integrations/
│   └── lib/
├── supabase/
│   └── update-product-images.sql  ← Scripts SQL
├── IMAGES_SETUP.md                ← Documentation complète
├── setup-images.bat               ← Script de setup
├── images-config.json             ← Config en JSON
└── package.json
```

## 💡 Recommandations

**Image Format:**
- Format : JPEG ou PNG
- Dimensions : 600x600px (carré)
- Taille : < 2MB (idéalement 500KB)
- Compressez avec : https://tinypng.com

**Performance:**
- Les images sont chargées en lazy-loading
- Elles se chargent au scroll
- Les images optimisées chargent plus vite

**Fallback:**
- Si aucune image n'est configurée, un cercle coloré s'affiche
- Cela permet un déploiement progressif

## 🔗 Références

**Fichier de la carte d'article:**
- `src/routes/index.tsx` - Lignes 227-273 (Composant ProductCard)

**Base de données:**
- Table : `product_prices`
- Colonne : `image_url`
- Schéma : {type, price, image_url}

**Configuration Vite:**
- Public assets sont servis depuis `/` directement
- Fichiers dans `public/` sont copiés à la racine
- Accès : `http://localhost:5173/images/nom-du-fichier.jpg`

## 📞 Support

Pour des questions :
1. Consultez `IMAGES_SETUP.md` pour le guide complet
2. Vérifiez `images-config.json` pour la config
3. Lancez le script `setup-images.bat` pour créer le dossier
