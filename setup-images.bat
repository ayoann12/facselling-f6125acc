@echo off
REM Script de création du dossier images
echo Création du dossier public/images...
if not exist "public\images" (
    mkdir "public\images"
    echo Dossier public\images créé avec succès
) else (
    echo Le dossier public\images existe déjà
)

echo.
echo Instructions :
echo 1. Placez vos images (JPEG/PNG) dans le dossier public\images
echo 2. Mettez à jour la table "product_prices" dans Supabase avec l'image_url
echo 3. Exemples: /images/polo-classic.jpg, /images/tshirt-basic.jpg
echo.
pause
