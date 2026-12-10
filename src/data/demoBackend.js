// Fausse base pour le mode démo : même fonctionnement que Firestore
// (écoute en direct, écriture, suppression), mais tout reste dans localStorage.
import { donneesDemo, ROLES_DEMO } from "./donneesDemo";

const CLE = "joker-demo-v4"; // v4 : liens de suivi, demandes et avis de l'appli client (étape 2)
let etat = charger();
const ecouteurs = new Set();

function charger() {
  try {
    const s = localStorage.getItem(CLE);
    if (s) {
      const e = JSON.parse(s);
      // Démo ouverte avant l'arrivée des rôles : on les ajoute sans toucher au reste.
      if (!e.roles) e.roles = ROLES_DEMO;
      return e;
    }
  } catch (e) {
    // données illisibles : on repart des exemples
  }
  const e = donneesDemo(new Date());
  try {
    localStorage.setItem(CLE, JSON.stringify(e));
  } catch (err) {
    // stockage plein ou bloqué : la démo marche quand même, sans mémoire
  }
  return e;
}

function sauver() {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch (e) {
    console.warn("Démo : impossible d'enregistrer", e);
  }
}

function notifier(col) {
  ecouteurs.forEach((e) => {
    if (e.col === col) e.emettre();
  });
}

// Un autre onglet a modifié la démo : on recharge et on prévient tout le monde.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (ev) => {
    if (ev.key !== CLE || !ev.newValue) return;
    try {
      etat = JSON.parse(ev.newValue);
      ecouteurs.forEach((e) => e.emettre());
    } catch (e) {
      // ignoré
    }
  });
}

const copie = (o) => JSON.parse(JSON.stringify(o));

export function ecouterCollection(col, onData) {
  const e = { col, emettre: () => onData(Object.values(etat[col] || {}).map(copie)) };
  ecouteurs.add(e);
  const t = setTimeout(e.emettre, 0);
  return () => {
    clearTimeout(t);
    ecouteurs.delete(e);
  };
}

export function ecouterDoc(col, id, onData) {
  const e = {
    col,
    emettre: () => {
      const d = (etat[col] || {})[id];
      onData(d ? copie(d) : null);
    },
  };
  ecouteurs.add(e);
  const t = setTimeout(e.emettre, 0);
  return () => {
    clearTimeout(t);
    ecouteurs.delete(e);
  };
}

export async function ecrireDoc(col, id, data, merge = true) {
  const k = String(id);
  etat[col] = etat[col] || {};
  const avant = etat[col][k];
  etat[col][k] = copie(merge && avant ? { ...avant, ...data } : data);
  sauver();
  notifier(col);
}

// Création seule (appli client) : "creeLe" = heure du serveur. Un document qui existe déjà
// est refusé, comme dans la vraie base (un seul avis par commande).
export async function creerDoc(col, id, data) {
  const k = id ? String(id) : "d_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  if (etat[col] && etat[col][k]) {
    const err = new Error("Document déjà existant");
    err.code = "permission-denied";
    throw err;
  }
  // "id" : comme la vraie base, qui donne l'id du document à ceux qui écoutent la collection.
  await ecrireDoc(col, k, { ...data, id: k, creeLe: Date.now() }, false);
  return k;
}

export async function supprimerDoc(col, id) {
  if (etat[col]) delete etat[col][String(id)];
  sauver();
  notifier(col);
}

export async function compteurSuivant(maxLocal) {
  const cur = etat.config?.compteurTickets?.n || 0;
  const next = Math.max(cur, maxLocal) + 1;
  await ecrireDoc("config", "compteurTickets", { n: next }, false);
  return next;
}

export function reinitialiserDemo() {
  localStorage.removeItem(CLE);
  sessionStorage.removeItem("joker-demo-user");
  localStorage.removeItem("joker-demo-user");
  window.location.reload();
}
