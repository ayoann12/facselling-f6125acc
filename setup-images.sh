#!/bin/bash
# Script de test des images (Linux/macOS)
# Usage: chmod +x setup-images.sh && ./setup-images.sh

echo "🖼️  Setup des images - facselling"
echo "=================================="
echo ""

# Créer le dossier images
if [ ! -d "public/images" ]; then
    echo "📁 Création du dossier public/images..."
    mkdir -p public/images
    echo "✅ Dossier créé"
else
    echo "✅ Dossier public/images existe déjà"
fi

echo ""
echo "📊 État des fichiers :"
echo "---"
echo "public/images/ :"
ls -lah public/images/ 2>/dev/null || echo "  (aucun fichier)"
echo ""

# Vérifier si vite est en cours d'exécution
if pgrep -f "vite dev" > /dev/null; then
    echo "✅ Vite server est en cours d'exécution"
    echo "   Les images seront servies depuis : http://localhost:5173/images/"
else
    echo "⚠️  Vite server n'est pas en cours d'exécution"
    echo "   Lancez : npm run dev"
fi

echo ""
echo "📋 Prochaines étapes :"
echo "1. Placez vos images dans public/images/"
echo "2. Mettez à jour product_prices dans Supabase"
echo "3. Accédez à http://localhost:5173/ pour voir les images"
echo ""
echo "💡 Exemple d'image_url : /images/polo-classic.jpg"
echo ""
