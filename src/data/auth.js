// Connexion avec un compte Firebase (gérant ou téléphone de la boutique).
// resterConnecte : le téléphone de la boutique reste connecté même après redémarrage ;
// sinon la connexion s'arrête à la fermeture du navigateur (gérant).
// En démo : mot de passe "demo" ; l'e-mail choisit le compte (gerant@…, comptoir@…,
// tout autre e-mail = un compte sans rôle, pour voir l'écran « pas d'accès »).
/* eslint-disable global-require */
import { DEMO } from "./mode";

let surChangementAuth;
let connexion;
let deconnexion;

if (DEMO) {
  const CLE = "joker-demo-user";
  const ecouteurs = new Set();
  const lire = () => {
    try {
      return JSON.parse(localStorage.getItem(CLE) || sessionStorage.getItem(CLE));
    } catch (e) {
      return null;
    }
  };
  const prevenir = () => ecouteurs.forEach((cb) => cb(lire()));
  surChangementAuth = (cb) => {
    ecouteurs.add(cb);
    setTimeout(() => cb(lire()), 0);
    return () => ecouteurs.delete(cb);
  };
  connexion = async (email, pw, resterConnecte = false) => {
    if (pw !== "demo") {
      const err = new Error("Mot de passe démo : demo");
      err.code = "auth/invalid-credential";
      throw err;
    }
    const nom = String(email).split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "") || "inconnu";
    const u = JSON.stringify({ email, uid: "demo-" + nom });
    localStorage.removeItem(CLE);
    sessionStorage.removeItem(CLE);
    (resterConnecte ? localStorage : sessionStorage).setItem(CLE, u);
    prevenir();
  };
  deconnexion = async () => {
    localStorage.removeItem(CLE);
    sessionStorage.removeItem(CLE);
    prevenir();
  };
} else {
  const fa = require("firebase/auth");
  const { auth } = require("../firebase");
  surChangementAuth = (cb) => fa.onAuthStateChanged(auth, cb);
  connexion = async (email, pw, resterConnecte = false) => {
    await fa.setPersistence(auth, resterConnecte ? fa.browserLocalPersistence : fa.browserSessionPersistence);
    return fa.signInWithEmailAndPassword(auth, email, pw);
  };
  deconnexion = () => fa.signOut(auth);
}

export { surChangementAuth, connexion, deconnexion };
