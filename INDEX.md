📚 INDEX - Guide des images pour les cartes d'articles
=====================================================

## 📁 Fichiers créés pour vous

### 📖 Documentation (lisez-les dans cet ordre)
1. **IMAGES_README.md** 
   - ⭐ COMMENCEZ ICI
   - Résumé complet et rapide
   - Structure du projet

2. **IMAGES_SETUP.md**
   - Guide détaillé et complet
   - Instructions pas à pas
   - Dépannage complet
   - Vérification

3. **IMAGES_GUIDE.html**
   - Version visuelle du guide
   - Ouvrez dans un navigateur
   - Meilleur pour lire confortablement

### 🛠️ Scripts d'installation
4. **setup-images.bat** (Windows)
   - Double-cliquez pour exécuter
   - Crée le dossier public/images

5. **setup-images.sh** (macOS/Linux)
   - chmod +x setup-images.sh && ./setup-images.sh
   - Crée le dossier public/images

### 📋 Configuration
6. **images-config.json**
   - Configuration en JSON
   - Référence des paramètres
   - Exemples de base de données

7. **IMAGE_OPTIMIZATION.ts**
   - Recommandations d'optimisation
   - Scripts de compression
   - Meilleures pratiques

### 🗄️ Base de données
8. **supabase/update-product-images.sql**
   - Scripts SQL pour Supabase
   - Exemples de mise à jour
   - Requêtes de vérification

## 🚀 Quick Start (5 minutes)

### 1️⃣ Créer le dossier
Windows:
  setup-images.bat

macOS/Linux:
  chmod +x setup-images.sh && ./setup-images.sh

Ou manuellement:
  mkdir public/images

### 2️⃣ Ajouter vos images
- Placez vos fichiers JPEG/PNG dans public/images/
- Recommandé: 600×600px, < 500KB

### 3️⃣ Mettre à jour Supabase
- Table: product_prices
- Colonne: image_url
- Valeur: /images/nom-du-fichier.jpg

Exemple SQL:
  UPDATE product_prices 
  SET image_url = '/images/polo-classic.jpg'
  WHERE type = 'polo_classic';

### 4️⃣ Vérifier
- Rechargez le site
- Ouvrez F12 → Network
- Cherchez /images/... avec status 200

## 📊 Structure du projet

facselling/
├── public/
│   └── images/              ← NOUVEAU: Ajouter vos images ici
├── src/
│   └── routes/
│       └── index.tsx        ← Utilise les images (ProductCard)
├── supabase/
│   └── update-product-images.sql
├── IMAGES_README.md         ← Résumé (LIRE D'ABORD)
├── IMAGES_SETUP.md          ← Guide complet
├── IMAGES_GUIDE.html        ← Version visuelle
├── images-config.json       ← Config
├── IMAGE_OPTIMIZATION.ts    ← Optimisation
├── setup-images.bat         ← Script Windows
└── setup-images.sh          ← Script macOS/Linux

## 💡 Points clés

✅ Le code supporte déjà les images (aucune modification du code nécessaire)
✅ Les images utilisent lazy-loading (chargement au scroll)
✅ Fallback sur cercle coloré si pas d'image
✅ Pas de compression automatique (optimisez avant d'uploader)
✅ URLs relatives : /images/nom-du-fichier.jpg

## ⚠️ Recommandations

Format: JPEG ou PNG (WebP = +30% compression)
Dimensions: 600×600px (carré)
Taille: < 500KB (objectif: 200KB)
Compression: tinypng.com ou squoosh.app
Performance: Lazy-loading intégré

## 🔗 Références rapides

ProductCard Component:
  File: src/routes/index.tsx (lines 227-273)
  Uses: image prop from product_prices table

Database:
  Table: product_prices
  Column: image_url
  Type: text

Public Folder:
  Path: public/images/
  Access: http://localhost:5173/images/nom-du-fichier.jpg

## 📞 Troubleshooting rapide

Images ne s'affichent pas?
  1. Vérifier le chemin: /images/nom-du-fichier.jpg
  2. Vérifier le fichier existe: public/images/nom-du-fichier.jpg
  3. Nettoyer le cache: Ctrl+Maj+Suppr
  4. Recharger: Ctrl+F5

Erreur 404 dans Network?
  1. Fichier n'existe pas ou chemin incorrect
  2. Vérifier: npm run dev lancé
  3. Vérifier la casse du nom

Images lentes?
  1. Compresser: tinypng.com
  2. Réduire taille: 600×600px max
  3. Utiliser WebP

## ✨ Prochaines étapes

1. Lisez IMAGES_README.md
2. Lancez setup-images.bat ou setup-images.sh
3. Préparez vos images (600×600px, compressées)
4. Placez dans public/images/
5. Mettez à jour Supabase
6. Testez!

===

📚 Pour plus de détails, consultez:
   - IMAGES_SETUP.md (guide complet)
   - IMAGES_GUIDE.html (version visuelle)
   - IMAGE_OPTIMIZATION.ts (optimisation)
