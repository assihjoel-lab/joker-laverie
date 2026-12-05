// Mode démo : toutes les données restent dans ce navigateur (localStorage),
// rien n'est lu ni écrit dans la vraie base Firebase.
// Activé par "npm run demo" (variable REACT_APP_DEMO=1).
export const DEMO = process.env.REACT_APP_DEMO === "1";
