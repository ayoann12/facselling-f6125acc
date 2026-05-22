# 🔀 Guide: Fusionner avec main

## Situation actuelle

Vous avez une branche de travail avec les fichiers pour les images des produits.

## Étapes de fusion

### Option 1: Utiliser VS Code (Recommandé)

1. **Ouvrir VS Code**
   - Terminal → New Terminal (ou Ctrl+`)

2. **Vérifier le statut**
   ```bash
   git status
   ```

3. **Ajouter les fichiers**
   ```bash
   git add -A
   ```

4. **Créer un commit**
   ```bash
   git commit -m "feat: Ajouter support des images pour les cartes d'articles
   
   - Créer le dossier public/images pour stocker les images des produits
   - Ajouter documentation complète (IMAGES_README.md, IMAGES_SETUP.md)
   - Ajouter guide visuel (IMAGES_GUIDE.html)
   - Ajouter scripts de setup (setup-images.bat, setup-images.sh)
   - Ajouter configuration (images-config.json, IMAGE_OPTIMIZATION.ts)
   - Ajouter exemples SQL pour Supabase
   
   Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
   ```

5. **Basculer sur main**
   ```bash
   git checkout main
   ```

6. **Fusionner la branche**
   ```bash
   git merge <nom-de-votre-branche> --no-ff
   ```

7. **Pousser les changements**
   ```bash
   git push origin main
   ```

### Option 2: Utiliser le script fourni

#### Windows:
```bash
merge-to-main.bat
```

#### macOS/Linux:
```bash
chmod +x merge-to-main.sh
./merge-to-main.sh
```

### Option 3: Via GitHub Desktop (si installé)

1. Ouvrir GitHub Desktop
2. Cliquer sur "Current Branch"
3. Sélectionner la branche de travail
4. Cliquer sur "Merge into main"
5. Cliquer "Push origin"

## ⚠️ Gestion des conflits

Si des conflits surviennent:

```bash
# 1. Voir les conflits
git status

# 2. Éditer les fichiers en conflit
# - Chercher les marqueurs <<<<<<, ======, >>>>>>>
# - Garder le code désiré
# - Supprimer les marqueurs

# 3. Ajouter les fichiers résolus
git add <fichier-conflictuel>

# 4. Continuer la fusion
git merge --continue

# 5. Pousser
git push origin main
```

## ✅ Vérification après fusion

```bash
# Voir l'historique
git log --oneline --graph -10

# Vérifier qu'on est sur main
git branch -v

# Voir les changements fusionnés
git diff main~1 main --stat
```

## 🧹 Nettoyer après fusion

```bash
# Supprimer la branche locale
git branch -d <nom-de-votre-branche>

# Supprimer la branche remote
git push origin --delete <nom-de-votre-branche>

# Mettre à jour les branches locales
git fetch --prune
```

## 📋 Checklist

- [ ] Tous les changements sont commitées (`git status` clean)
- [ ] Vous êtes sur la bonne branche de travail
- [ ] `git add -A` a été exécuté
- [ ] Le commit a un bon message descriptif
- [ ] Vous avez basculé sur `main`
- [ ] La fusion s'est bien déroulée (pas de conflits)
- [ ] Les changements ont été poussés (`git push origin main`)
- [ ] La branche de travail a été supprimée

## 🔍 Commandes utiles

```bash
# Voir la branche courante
git branch

# Voir toutes les branches (local + remote)
git branch -a

# Voir l'historique complet
git log --oneline --all --graph

# Annuler la dernière fusion (si problème)
git revert HEAD

# Rebase au lieu de merge (merge linéaire)
git rebase main
git push origin main -f  # ⚠️ Attention: rebase rewrite l'historique
```

## 📞 Support

En cas de problème:
- Consultez GitHub docs: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests
- Ou exécutez: `git help merge`
