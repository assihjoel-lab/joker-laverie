// Mode démo : toutes les données restent dans ce navigateur (localStorage),
// rien n'est lu ni écrit dans la vraie base Firebase.
// Activé par "npm run demo" (variable REACT_APP_DEMO=1).
export const DEMO = process.env.REACT_APP_DEMO === "1";

// Connexion du téléphone de la boutique par le compte « comptoir », et rôles
// (voir SECURITE.md, étape 1). À passer à true seulement quand le compte comptoir
// et la collection "roles" existent dans la console Firebase.
// Tant que c'est false, l'accès reste comme avant : les employés entrent avec leur
// nom et leur PIN, sans compte, et tout compte connecté arrive côté gérant.
export const CONNEXION_COMPTOIR = false;
