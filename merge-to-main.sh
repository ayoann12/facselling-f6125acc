# Script pour fusionner la branche avec main (Git CLI)
# Exécutez ceci dans le terminal/bash de VS Code

#!/bin/bash

echo "========================================="
echo "  Fusion avec la branche main"
echo "========================================="
echo ""

# Aller au répertoire du projet
cd c:/dev/facselling/facselling.worktrees/copilot-worktree-2026-05-22T11-53-50

# Vérifier le statut
echo "📊 Statut Git actuel:"
git status --short
echo ""

# Afficher la branche courante
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
echo "🌿 Branche courante: $CURRENT_BRANCH"
echo ""

# Ajouter tous les changements
echo "📝 Ajout des fichiers modifiés..."
git add -A
echo "✅ Fichiers ajoutés"
echo ""

# Créer un commit
echo "💾 Création du commit..."
git commit -m "feat: Ajouter support des images pour les cartes d'articles

- Créer le dossier public/images pour stocker les images des produits
- Ajouter documentation complète (IMAGES_README.md, IMAGES_SETUP.md)
- Ajouter guide visuel (IMAGES_GUIDE.html)
- Ajouter scripts de setup (setup-images.bat, setup-images.sh)
- Ajouter configuration (images-config.json, IMAGE_OPTIMIZATION.ts)
- Ajouter exemples SQL pour Supabase
- Les images s'affichent via le composant ProductCard avec lazy-loading
- Format: JPEG/PNG, dimensions: 600x600px, taille: <500KB

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"

if [ $? -eq 0 ]; then
    echo "✅ Commit créé"
else
    echo "⚠️  Rien à committer (changements déjà stagés ou aucun changement)"
fi

echo ""
echo "========================================="
echo "  Fusion avec main"
echo "========================================="
echo ""

# Basculer sur main
echo "🔀 Basculement sur la branche main..."
git checkout main
echo "✅ Maintenant sur main"
echo ""

# Fusionner la branche
echo "🔗 Fusion de $CURRENT_BRANCH dans main..."
git merge $CURRENT_BRANCH --no-ff -m "Merge: Ajouter support des images pour les cartes d'articles"

if [ $? -eq 0 ]; then
    echo "✅ Fusion réussie!"
else
    echo "❌ Erreur lors de la fusion"
    echo "Résolvez les conflits et relancez: git merge --continue"
    exit 1
fi

echo ""
echo "📋 Log des 5 derniers commits:"
git log --oneline -5
echo ""

echo "========================================="
echo "  ✅ Fusion terminée!"
echo "========================================="
echo ""
echo "🚀 Prochaines étapes:"
echo "1. Pousser les changements: git push origin main"
echo "2. Nettoyer la branche locale: git branch -d $CURRENT_BRANCH"
echo "3. Nettoyer la branche remote: git push origin --delete $CURRENT_BRANCH"
echo ""
