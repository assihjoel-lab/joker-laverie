# 🃏 JOKER Laverie & Service

## Déploiement Netlify

1. Va sur netlify.com → "Add new site" → "Deploy manually"
2. Installe les dépendances : `npm install`
3. Build : `npm run build`
4. Glisse le dossier `build/` sur Netlify Drop

## Règles Firestore

Voir [SECURITE.md](SECURITE.md) : constat, étapes à suivre dans la console Firebase, et règles prêtes à publier dans le dossier [`firebase/`](firebase/) (avec leurs tests).

⚠️ La règle « connecté = tout permis » (`request.auth != null`) ne suffit pas : n'importe qui peut se créer un compte sur le projet.
