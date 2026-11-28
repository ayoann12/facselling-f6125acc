# Event Style Hub

Je veux créer une plateforme de vente de vêtements pour un évènement avec les outils Google. L'utilisateur normal doit pouvoir passer une commande en renseignant son nom/prénom (texte libre), sa ville (liste déroulante) et le vêtement qu'il veut prendre. Le choix doit se faire selon les critères type de vêtement (polo, tshirt), couleur (blanc, noir, jaune, bleu), taille (XS, S, M, L, XL, XXL, XXXL) et quantité. Les propositions doivent dépendre de ce qu'il y a dans le stock global. Une popup doit permettre à l'utilisateur de confirmer sa commande avant de la valider. Dans le backoffice, on doit avoir le droit vendeur permettant à celui qui l'a de visualiser les commandes faites dans sa ville, de renseigner si la commande a été payée, livrée ou annulée. Si la commande est annulée, c'est alors comme si elle n'a jamais été faite. Le vendeur doit voir aussi l'état financier, c'est-à-dire le montant potentiel lié aux commandes non annulées et le montant réel lié aux commandes payées. Un flag doit permettre au vendeur de savoir si une commande de sa ville est disponible dans son stock ou dans le stock global en dehors du sien. Le droit superviseur doit permettre les mêmes actions que le droit vendeur, mais pour toutes les villes. En plus de cela, le superviseur doit avoir la possibilité de modifier le stock de chaque ville. Le superviseur peut filtrer son rapport par ville ou avoir une visibilité globale

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://facselling.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8da1de5c-d280-485a-a823-e7f9ad6cf235).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
