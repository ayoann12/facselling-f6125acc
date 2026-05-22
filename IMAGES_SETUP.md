# Guide: Ajouter des images aux cartes d'articles

## 📁 Structure

Les images des produits doivent être placées dans le dossier **`public/images/`**.

## 🚀 Étapes d'installation

### 1. Créer le dossier (si pas fait automatiquement)

Sous Windows, exécutez :
```bash
mkdir public\images
```

Sous macOS/Linux :
```bash
mkdir -p public/images
```

Ou simplement lancez le script fourni :
```bash
setup-images.bat  # Windows
```

### 2. Ajouter vos images

Placez vos fichiers image dans `public/images/` :
- `polo-classic.jpg`
- `tshirt-basic.jpg`
- `polo-premium.jpg`
- etc.

**Format recommandé :**
- Format : JPEG ou PNG
- Dimensions : 600x600px (carré) ou plus grand
- Taille : < 2MB par image
- Optimisation : compressez vos images pour le web

### 3. Mettre à jour la base de données

Accédez à **Supabase** → Table `product_prices` et mettez à jour la colonne `image_url` :

| type | price | image_url |
|------|-------|-----------|
| polo_classic | 25000 | `/images/polo-classic.jpg` |
| tshirt_basic | 15000 | `/images/tshirt-basic.jpg` |
| polo_premium | 35000 | `/images/polo-premium.jpg` |

**Important:** Le chemin doit commencer par `/images/` pour être accessible.

## 🎨 Exemples

Pour ajouter une image au polo classique :

1. **Téléchargez** une image PNG/JPEG et renommez-la `polo-classic.jpg`
2. **Placez-la** dans `public/images/`
3. **Mettez à jour** Supabase : `image_url = '/images/polo-classic.jpg'`
4. **Rechargez** le site pour voir l'image

## 🔍 Vérification

- Ouvrez l'inspecteur réseau du navigateur (F12)
- Accédez à la page de commande
- Vérifiez que les images se chargent correctement (status 200)
- Les chemins doivent être : `https://votresite.com/images/nom-du-fichier.ext`

## ⚠️ Dépannage

**Les images ne s'affichent pas ?**
1. Vérifiez le chemin dans Supabase (doit commencer par `/images/`)
2. Vérifiez que le fichier existe dans `public/images/`
3. Videz le cache du navigateur (Ctrl+Maj+Suppr)
4. Rechargez la page

**Les images sont lentes ?**
1. Compressez vos images (tinypng.com)
2. Utilisez le format WebP pour meilleure compression
3. Réduisez les dimensions si > 1MB

## 📚 Architecture du code

Les images sont référencées dans le composant `ProductCard` (ligne 241 de `src/routes/index.tsx`) :

```tsx
{image ? (
  <img src={image} alt={`${TYPE_LABEL[type]} ${COLOR_LABEL[color]}`} className="w-full h-full object-cover" loading="lazy" />
) : (
  // Fallback si pas d'image
  <div className="absolute inset-0 flex items-center justify-center">
    <div className="h-28 w-28 rounded-full border-4 border-foreground/10" style={{ background: COLOR_HEX[color] }} />
  </div>
)}
```

Les images sont chargées en lazy-loading pour optimiser les performances.
