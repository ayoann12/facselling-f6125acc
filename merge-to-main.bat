@echo off
REM Script pour fusionner la branche actuelle avec main
REM Utilisation: merge-to-main.bat

cd /d c:\dev\facselling\facselling.worktrees\copilot-worktree-2026-05-22T11-53-50

echo.
echo ========================================
echo  Fusion avec la branche main
echo ========================================
echo.

REM Vérifier le statut actuel
echo Statut Git actuel:
git status --short
echo.

REM Afficher la branche courante
for /f "tokens=*" %%i in ('git rev-parse --abbrev-ref HEAD') do set CURRENT_BRANCH=%%i
echo Branche courante: %CURRENT_BRANCH%
echo.

REM Ajouter tous les changements
echo Ajout des fichiers modifiés...
git add -A

REM Créer un commit si nécessaire
echo Création du commit...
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

echo.
echo ========================================
echo  Fusion avec main
echo ========================================
echo.

REM Basculer sur main
echo Basculement sur la branche main...
git checkout main

REM Fusionner la branche
echo Fusion de %CURRENT_BRANCH% dans main...
git merge %CURRENT_BRANCH% --no-ff -m "Merge: Ajouter support des images pour les cartes d'articles"

echo.
echo ✅ Fusion réussie!
echo.
echo Affichage du log:
git log --oneline -5
echo.
echo Prochaines étapes:
echo - Pousser les changements: git push origin main
echo.
pause
