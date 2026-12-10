# Sécurité de la base de données (Firebase)

## En bref

- **Le problème.** Les applis JOKER lisent et écrivent dans la base `joker-laverie` **sans connexion** : l'écran « Qui travaille ? » et l'appli client chargent tout avant que quiconque se connecte. Les règles de la base sont donc très probablement ouvertes : n'importe qui sur Internet peut lire les fiches clients et les codes PIN, ou modifier et effacer les données.
- **Le plus grave.** Une personne mal intentionnée pourrait remplacer les numéros Flooz / T-Money par les siens. Les clients enverraient alors leur argent à quelqu'un d'autre.
- **La solution, en 3 étapes :**
  - **Étape 0**, tout de suite, dans la console Firebase : des vérifications, sans aucun risque pour la boutique.
  - **Étape 1** : un compte « comptoir » pour le téléphone de la boutique, puis de nouvelles règles. Cela ferme les codes, l'argent, les réglages et les suppressions.
  - **Étape 2** : réécrire l'appli client pour qu'elle ne télécharge plus toute la base. Cela ferme les données des clients.

> ✅ **Les étapes 1 et 2 sont faites** (5 et 10 décembre 2026). Les règles en ligne sont celles de [`firebase/firestore.etape2.rules`](firebase/firestore.etape2.rules).

---

## 1. Ce que j'ai constaté (décembre 2026)

Quatre applis utilisent la même base `joker-laverie` :

| Appli | Pour qui | Connexion | Ce qu'elle lit | Ce qu'elle écrit |
|---|---|---|---|---|
| **joker-laverie**, mode employé | les employés | **aucune** : le PIN est vérifié dans le navigateur | **tout** (20 collections et réglages), avant même le choix de l'employé, y compris les PIN et `config/adminPw` | commandes, clients, livreurs, dépenses, clôtures, journal, compteur de tickets |
| **joker-laverie**, mode gérant | toi | e-mail et mot de passe Firebase | tout | tout, y compris les suppressions |
| **joker-laverie**, vitrine (`?vitrine=1`) | le public | aucune | friperie, statut de la boutique, et aussi, sans les afficher, toutes les commandes et fiches clients | rien |
| **joker-client** (joker-client.vercel.app) | les clients | **aucune** | **toutes** les commandes et **toutes** les fiches clients (nom, téléphone, adresse, position GPS des ramassages, points), puis le tri se fait dans le navigateur | demandes de ramassage (commandes « RAM-1234 »), fiches clients, avis |
| **joker-laverie-client** et **joker-laverie-gerant** | anciennes versions | comme ci-dessus | comme ci-dessus | comme ci-dessus |

**Pourquoi je pense que la base est ouverte.** Si les règles exigeaient une connexion, la liste « Qui travaille ? » serait vide et aucun employé ne pourrait travailler. Or la boutique tourne. La règle écrite dans le `README` (« connecté = tout permis ») n'est donc pas celle qui est appliquée. De toute façon, elle ne suffirait pas : **n'importe qui peut se créer un compte Firebase** sur ton projet avec la clé publique des applis.

**Je n'ai pas interrogé ta vraie base** pour le vérifier. Je n'ai lu que le code. La confirmation se fait en 1 minute, à l'étape 0.

**Ce que n'importe qui peut faire aujourd'hui, si c'est confirmé :**

- **Lire :**
  - les noms, numéros, adresses et positions GPS de tous tes clients ;
  - le détail et le montant de toutes les commandes ;
  - les PIN des employés et le mot de passe admin ;
  - les dépenses, clôtures et chiffre d'affaires ;
  - les numéros des livreurs.
- **Modifier :**
  - les numéros Flooz / T-Money ;
  - les tarifs ;
  - les points de fidélité ;
  - marquer une commande « payée ».
- **Effacer :** toutes les commandes et tous les clients.

**La clé `apiKey` dans le code n'est pas le problème.** Elle est faite pour être visible. Ce qui protège une base Firebase, ce sont **ses règles**.

**Autres défauts trouvés :**

- **Codes clients faciles à deviner.** Un code comme `CLI-AKO0001` = les 3 premières lettres du nom + les 4 derniers chiffres du téléphone. L'appli client accepte même le numéro de téléphone seul pour afficher les commandes de quelqu'un.
- **L'avis du client efface la note de l'employé.** Il est enregistré dans le champ `note` de la commande, qui contient déjà la note écrite par l'employé (« tache de stylo… »).
- **Deux demandes de ramassage peuvent porter le même numéro.** Il est tiré au hasard entre 1000 et 9999, et la seconde écrase alors la première.

---

## 2. Étape 0 — à faire maintenant (console Firebase, sans risque)

Va sur <https://console.firebase.google.com>, puis ouvre le projet **joker-laverie**.

1. **Regarde les règles actuelles.** Va dans **Firestore Database → Règles**.
   - **Copie tout le texte dans un fichier et garde-le.** C'est ta sauvegarde : en cas de problème plus tard, tu le recolles et tout revient comme avant.
   - Si tu vois `allow read, write: if true;`, ou une date comme `request.time < timestamp.date(2026, …)` (le « mode test »), la base est ouverte.
2. **Vérifie les numéros Flooz et T-Money.** Ce sont ceux de l'appli gérant (Réglages → Paiements). Ils doivent être les tiens. Les numéros par défaut dans le code sont +228 79 62 10 85 (Flooz) et +228 93 64 35 96 (T-Money).
3. **Regarde la liste des comptes.** Va dans **Authentication → Users**. Normalement, il n'y a que le tien. Supprime ceux que tu ne connais pas.
4. **Bloque la création de comptes depuis les applis.** Va dans **Authentication → Settings → User actions**. Si l'option existe dans ton projet, décoche **« Enable create (sign-up) »**. Tu pourras toujours créer des comptes toi-même depuis la console.
5. **Vérifie le mot de passe admin.** Il se trouve dans Réglages de l'appli gérant. S'il ressemble à un mot de passe que tu utilises ailleurs (e-mail, Firebase), change celui d'ailleurs : il est lisible par tous aujourd'hui.
6. **Éteins les anciennes applis.** Si `joker-laverie-client` ou `joker-laverie-gerant` sont encore en ligne (Netlify ou Vercel) et ne servent plus, supprime-les. Elles lisent la même base.

---

## 3. Le nouveau fonctionnement

| Qui | Comment il entre | Ce qu'il peut faire |
|---|---|---|
| **Gérant** | son compte Firebase, comme aujourd'hui | tout |
| **Téléphone de la boutique** (« comptoir ») | un compte Firebase partagé, connecté **une seule fois** sur le téléphone. Ensuite, chaque employé choisit son nom et tape son PIN, comme aujourd'hui. Le PIN dit *qui* travaille ; c'est le compte comptoir qui protège la base. | créer et suivre les commandes, mettre à jour les fiches clients et les points, encaisser, ajouter une dépense, clôturer la journée **une fois**, écrire au journal |
| **Client** | pas de compte | voir les prix et la vitrine, envoyer une demande de ramassage, laisser un avis, voir **sa** commande (à l'étape 2 : seulement avec le lien secret de son ticket) |

**Ce que le comptoir ne peut plus faire :**

- voir ou changer les tarifs, les numéros Flooz / T-Money, le mot de passe admin ou les PIN ;
- supprimer une commande, un client ou une dépense ;
- modifier une clôture déjà faite ;
- lire le journal ;
- voir le stock, la friperie (ventes) ou les clôtures mensuelles.

**Qui a quel rôle ?** C'est noté dans une collection `roles` de la base, que **seul toi** remplis depuis la console : un document par compte, avec `role` = `gerant` ou `comptoir`. Un compte qui n'y figure pas n'a aucun droit.

---

## 4. Étape 1 — fermer les codes, l'argent et les réglages

> ✅ **Étape 1 faite le 5 décembre 2026.** Le compte `comptoir@joker.local` et les rôles existent, l'appli est publiée avec la connexion comptoir, le téléphone de la boutique est connecté, et les règles de [`firebase/firestore.rules`](firebase/firestore.rules) sont publiées. Les anciennes règles (base ouverte à tous) sont gardées dans [`firebase/firestore.avant-2026-12-05.rules`](firebase/firestore.avant-2026-12-05.rules).

**Ce qui a changé dans l'appli joker-laverie** :

> **Interrupteur.** Tout ce qui suit dépend de `CONNEXION_COMPTOIR` dans [`src/data/mode.js`](src/data/mode.js), qui vaut maintenant `true`. Avec `false`, l'appli reprend l'accès d'avant (nom + PIN, et tout compte connecté arrive côté gérant).

- **Au premier lancement, un écran « Connexion ».**
  - Sur le téléphone de la boutique, on y entre le compte comptoir **une seule fois**, en laissant cochée la case « Rester connecté sur ce téléphone ». Le téléphone reste ensuite connecté, même après un redémarrage.
  - Le gérant y entre son propre compte. La case est alors décochée : la connexion s'arrête à la fermeture du navigateur.
- **L'appli lit le rôle du compte.** Avec le compte comptoir, on arrive sur « Qui travaille ? », puis sur l'espace employé après le PIN. Avec ton compte, on arrive sur le tableau de bord gérant.
- **Un compte sans rôle voit l'écran « Ce compte n'a pas encore d'accès ».** Cet écran affiche l'**UID** du compte, avec un bouton pour le copier : pratique pour le point 3 ci-dessous.
- **Les listes se rechargent** après chaque connexion ou déconnexion.
- **Contrainte à connaître :** si tu te connectes en gérant sur le téléphone de la boutique (bouton « Accès gérant »), il faudra reconnecter le compte comptoir après ta déconnexion. L'écran de connexion le rappelle.
- **En démo**, on teste avec `comptoir@demo` ou `gerant@demo` (mot de passe `demo`). Tout autre e-mail donne un compte sans rôle.

**Ce que tu fais dans la console, dans cet ordre :**

1. **Crée le compte comptoir.** Va dans **Authentication → Users → Add user**. Choisis un e-mail (par exemple `comptoir@…`) et un mot de passe long. Ne le donne à personne : c'est toi qui le tapes sur le téléphone.
2. **Note les UID.** Dans la liste des comptes, copie la colonne **User UID** de ton compte et de celui du comptoir.
3. **Crée la collection `roles`.** Va dans **Firestore Database → Données → Commencer une collection**, avec l'ID `roles`.
   - Pour ton compte : un document dont l'**ID** est ton UID, avec un champ `role` (type string) qui vaut `gerant`.
   - Pour le comptoir : un document dont l'ID est son UID, avec `role` = `comptoir`.
4. **Allume l'interrupteur et publie l'appli** : `CONNEXION_COMPTOIR = true` dans `src/data/mode.js`, test en démo, puis publication. ⚠️ Fais les points 1 à 3 **avant**. Sinon, dès la publication, tout le monde tombe sur « Ce compte n'a pas encore d'accès », toi compris (l'écran affiche alors ton UID, pour réparer tout de suite). Et tant que le téléphone de la boutique n'est pas connecté (point 5), les employés ne peuvent pas travailler : prévois ce point juste après la publication.
5. **Sur le téléphone de la boutique**, connecte-toi une fois avec le compte comptoir, case « Rester connecté » cochée.
6. **Publie les règles.** Va dans **Firestore Database → Règles**, remplace tout par le contenu de [`firebase/firestore.rules`](firebase/firestore.rules), puis clique sur **Publier**.
7. **Vérifie que tout marche :**
   - le téléphone de la boutique : dépôt, remise, caisse ;
   - ton compte gérant ;
   - l'appli client, ouverte dans une fenêtre de navigation privée : suivi d'un ticket, demande de ramassage.
8. **En cas de problème**, recolle les règles sauvegardées à l'étape 0 et clique sur **Publier**. Tout redevient comme avant en une minute.

**Ce qui reste ouvert après l'étape 1 :** la **lecture** des commandes et des fiches clients. L'appli client en a encore besoin telle qu'elle est écrite. En revanche, le public ne peut plus que :

- **ajouter** une demande de ramassage, qui ne peut être ni payée, ni avancée, ni écraser une commande existante ;
- **ajouter** une ligne à l'historique d'un client, sans toucher à ses points, son nom ou son numéro ;
- **noter** une commande, de 1 à 5.

---

## 5. Étape 2 — protéger les données des clients

> ✅ **Étape 2 faite le 10 décembre 2026.**
> - Règles de transition publiées (12 h 58), après avoir vérifié que les règles en place étaient exactement [`firebase/firestore.rules`](firebase/firestore.rules) (sauvegarde).
> - Appli publiée (commit f876cfc) ; le gérant a ouvert l'appli : les 57 fiches clients ont reçu leur lien et leur fiche de suivi.
> - joker-client.vercel.app renvoie vers joker-laverie.vercel.app/c (307, en gardant `?code=` / `?ticket=`).
> - Règles de l'étape 2 publiées (13 h 07). Vérifié sans compte : commandes, clients, demandes, avis et numéros de paiement refusés ; une fiche de suivi se lit seulement avec son lien ; prix, promos et friperie restent publics. L'appli gérant marche.
> - **En cas de problème** : recoller [`firebase/firestore.transition.rules`](firebase/firestore.transition.rules) et cliquer sur **Publier**.

**Le principe.** L'appli client ne télécharge plus la base. Chaque client a une **fiche de suivi** publique et minimale dans `suivi/{jeton}` :
- ce qu'elle contient : prénom, points, code de parrainage, numéros Flooz / T-Money, et les commandes (en cours + 10 dernières rendues : étape, articles en bref, total, reste à payer, heure promise, livraison) ;
- ce qu'elle ne contient **pas** : téléphone, adresse, position GPS, notes d'atelier, nom de famille.

Le jeton est un code secret de 24 caractères, impossible à deviner. Il est dans le QR code du ticket et dans les messages WhatsApp (reçu, prêt, merci). Il remplace `?code=CLI-…`.

**Ce qui est fait dans l'appli (dépôt joker-laverie) :**

- **Appli client** : [`src/client/`](src/client/), à l'adresse **joker-laverie.vercel.app/c**. Elle lit seulement `suivi/{jeton}` et les infos publiques (prix, cadeaux, statut, promotions, friperie). Elle écrit seulement dans `demandes` (ramassage, livraison) et `avis` (un par commande).
- **Boutique** :
  - chaque client reçoit un jeton : au dépôt, à l'envoi de son lien, et une fois pour tous les anciens clients sur l'appareil du gérant ;
  - les fiches `suivi` sont réécrites seulement quand leur contenu change ([`src/metier/suivi.js`](src/metier/suivi.js)) ;
  - la section **« Demandes »** de l'accueil transforme une demande en vraie commande, après appel au client ;
  - l'avis du client va dans `avisNote` : la note de l'atelier n'est plus écrasée ;
  - le gérant peut **changer le lien** d'un client (l'ancien ne marche plus).
- **Le QR code du ticket** est fabriqué dans l'appli : le lien secret n'est plus envoyé à un service extérieur.

**Règles, dans l'ordre de mise en ligne (chaque étape avec l'accord du gérant) :**

1. [`firebase/firestore.transition.rules`](firebase/firestore.transition.rules) : les règles de l'étape 1, plus `suivi`, `demandes` et `avis`. Elles n'enlèvent rien à personne.
2. Mise en ligne de l'appli ; le gérant ouvre son appli, ce qui crée les liens de tous les clients.
3. **joker-client.vercel.app** renvoie vers **/c** (même méthode que les anciennes applis : redirection et service worker « kill-switch »).
4. [`firebase/firestore.etape2.rules`](firebase/firestore.etape2.rules) : plus aucune lecture publique de `commandes` ni de `clients`, et plus aucune écriture de l'ancienne appli client.

Avant chaque publication, sauvegarder les règles en place (comme à l'étape 1).

---

## 6. Pour aller plus loin (facultatif)

- **App Check** (Firebase → App Check) : seules tes applis peuvent alors écrire dans la base. Cela freine les robots qui enverraient de fausses demandes de ramassage.
- **Les PIN des employés** sont stockés en clair. Après l'étape 1, seul le téléphone de la boutique peut les lire. On pourra les chiffrer plus tard.
- **Téléphone perdu ou volé** : dans **Authentication → Users**, désactive le compte comptoir et change son mot de passe.

---

## 7. Tester les règles (pour un développeur)

Les tests sont dans [`firebase/regles.test.mjs`](firebase/regles.test.mjs). Ils font 79 tests : public, compte sans rôle, comptoir et gérant, pour l'étape 1, la transition et l'étape 2. Ils tournent sur l'**émulateur local** de Firebase, avec un projet fictif `demo-…`, et ne touchent jamais la vraie base.

```bash
cd firebase
npm install
npm test        # nécessite Java 21 et firebase-tools
```

Sans émulateur, tu peux aussi essayer une règle dans la console : **Firestore → Règles → Terrain de jeu des règles** (*Rules Playground*).
