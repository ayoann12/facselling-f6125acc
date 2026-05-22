// .vite/image-optimization.config.ts
// Configuration pour optimiser les images dans Vite

/**
 * Recommandations pour les images des produits
 * 
 * 1. FORMATS SUPPORTÉS
 *    - JPEG : Bon pour les photos, taille réduite
 *    - PNG : Bon pour les images avec transparence
 *    - WebP : Meilleure compression (+ 25-35% vs JPEG)
 * 
 * 2. DIMENSIONS
 *    - Minimum : 600×600px
 *    - Recommandé : 600×600px ou 1200×1200px
 *    - Maximum : Ne pas dépasser 2000×2000px
 * 
 * 3. TAILLE DE FICHIER
 *    - JPEG : 50-500KB (objectif : 200KB)
 *    - PNG : 100-800KB (objectif : 300KB)
 *    - WebP : 30-300KB (objectif : 150KB)
 * 
 * 4. OPTIMISATION AVANT L'UPLOAD
 *    
 *    Outils gratuits :
 *    - TinyPNG : https://tinypng.com (lossy)
 *    - Squoosh : https://squoosh.app (local, rapide)
 *    - ImageMagick : convert image.jpg -resize 600x600 small.jpg
 *    
 *    CLI ImageMagick :
 *    ```bash
 *    # Redimensionner et compresser
 *    convert polo-classic.jpg -resize 600x600 -quality 85 polo-classic-opt.jpg
 *    ```
 *    
 *    CLI ffmpeg (WebP) :
 *    ```bash
 *    # Convertir en WebP
 *    cwebp -q 80 polo-classic.jpg -o polo-classic.webp
 *    ```
 * 
 * 5. PERFORMANCE
 *    - Les images utilisent lazy-loading (chargement au scroll)
 *    - Les images optimisées chargent en < 200ms
 *    - Chaque image économise 50KB = 5ms de chargement sur 4G
 * 
 * 6. STRUCTURE DE NOMMAGE
 *    ```
 *    public/images/
 *    ├── polo-classic.jpg
 *    ├── polo-classic.webp       (optionnel, meilleure compression)
 *    ├── tshirt-basic.jpg
 *    ├── tshirt-basic.webp
 *    ├── polo-premium.jpg
 *    └── polo-premium.webp
 *    ```
 * 
 * 7. CONFIGURATION SUPABASE
 *    - Pour JPEG : image_url = '/images/polo-classic.jpg'
 *    - Pour WebP : image_url = '/images/polo-classic.webp'
 *    - URLs externes : 'https://cdn.example.com/images/...'
 * 
 * 8. VÉRIFICATION APRÈS UPLOAD
 *    ```bash
 *    # Vérifier les dimensions
 *    identify public/images/polo-classic.jpg
 *    # Résultat: public/images/polo-classic.jpg JPEG 600x600 ...
 *    
 *    # Vérifier la taille
 *    ls -lh public/images/
 *    ```
 * 
 * 9. DÉPANNAGE COURANT
 *    
 *    Q: Les images se chargent lentement ?
 *    A: Réduisez la compression (qualité 75-85 pour JPEG)
 *       Utilisez WebP pour 30% de compression en plus
 *    
 *    Q: Les images pixelisées ?
 *    A: Augmentez la qualité (85-95 pour JPEG)
 *       Ou uploadez une image source plus grande
 *    
 *    Q: Quelle qualité pour JPEG ?
 *    A: 85 est le sweet spot (bon équilibre qualité/taille)
 *       Essayez 80 pour mobile (économise 10% de bande)
 * 
 * 10. SCRIPT D'OPTIMISATION EN BATCH
 *     
 *     Windows (batch) :
 *     ```batch
 *     REM Optimiser toutes les images JPG
 *     for %%f in (public\images\*.jpg) do (
 *         magick "%%f" -resize 600x600 -quality 85 "%%~nf"
 *     )
 *     ```
 *     
 *     macOS/Linux (bash) :
 *     ```bash
 *     # Optimiser toutes les images
 *     for img in public/images/*.jpg; do
 *       convert "$img" -resize 600x600 -quality 85 "${img%.jpg}-opt.jpg"
 *     done
 *     ```
 */

// Voici une configuration recommandée pour Vite :

export const imageOptimizationConfig = {
  // Déclarer les images comme assets statiques
  assetsInclude: ['**/*.jpg', '**/*.jpeg', '**/*.png', '**/*.webp', '**/*.gif'],
  
  // Configuration de build
  build: {
    // Copier les assets non modifiés
    assetsDir: 'assets',
    
    // Inline assets < 4KB, copy > 4KB
    assetsInlineLimit: 4096,
    
    // Optimiser les images lors du build
    minify: 'terser',
  },
};

// Notes d'utilisation en production :
// 1. Les images dans public/ sont copiées telles quelles
// 2. Vite ne compresse pas automatiquement les images
// 3. Compressez les images AVANT de les placer dans public/
// 4. Utilisez un CDN pour la distribution globale
// 5. Considérez un service d'optimisation d'images (Cloudinary, Imgix)

/**
 * CHECKLIST AVANT DE DÉPLOYER
 * 
 * ✅ Dimensions : 600×600px (ou multiples)
 * ✅ Qualité JPEG : 80-85
 * ✅ Taille fichier : < 500KB
 * ✅ Format : JPEG, PNG, ou WebP
 * ✅ Path URL : '/images/nom-du-fichier.ext'
 * ✅ Base de données : image_url mise à jour
 * ✅ Test local : npm run dev → vérifier F12 Network
 * ✅ Fallback : Cercle coloré si image manquante
 */

export default imageOptimizationConfig;
