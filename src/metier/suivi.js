// Fiche de suivi d'un client, lue par l'appli client (collection "suivi").
// Le nom du document est un jeton secret : seul celui qui a le lien peut la lire.
// Elle ne contient que ce dont le client a besoin : ni téléphone, ni adresse,
// ni position GPS, ni notes de l'atelier (voir SECURITE.md, étape 2).
import { etapeDe } from "./etapes";
import { resteAPayer } from "./paiements";
import { resumeServices, noteClient } from "./commandes";
import { listeClients, jourDeCommande } from "./clientele";
import { jourISO } from "./format";
import { BOUTIQUE, FLOOZ_DEFAUT, TMONEY_DEFAUT } from "./constantes";

export const VERSION_SUIVI = 1;
// Nombre de commandes déjà remises gardées dans la fiche (les commandes en cours y sont toutes).
export const MAX_REMISES = 10;

// Sans 0/O, 1/l/I : plus facile à recopier si besoin.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function octetsAleatoires(n) {
  // Tous les navigateurs ont window.crypto ; Math.random ne sert que pour les tests.
  const c = typeof window !== "undefined" ? window.crypto : undefined;
  if (c && typeof c.getRandomValues === "function") return c.getRandomValues(new Uint8Array(n));
  const t = new Uint8Array(n);
  for (let i = 0; i < n; i++) t[i] = Math.floor(Math.random() * 256);
  return t;
}

// Jeton secret de 24 caractères (environ 139 bits) : impossible à deviner.
export function nouveauJeton(longueur = 24) {
  let s = "";
  // On écarte les octets trop grands pour que chaque caractère soit également probable.
  const limite = 256 - (256 % ALPHABET.length);
  while (s.length < longueur) {
    const octets = octetsAleatoires(longueur * 2);
    for (let i = 0; i < octets.length && s.length < longueur; i++) {
      if (octets[i] < limite) s += ALPHABET[octets[i] % ALPHABET.length];
    }
  }
  return s;
}

export function estJeton(t) {
  return typeof t === "string" && /^[A-Za-z0-9]{20,64}$/.test(t);
}

// Lien personnel du client. En démo, il pointe vers la démo (même navigateur, mêmes données).
export function lienSuivi(jeton, origine = BOUTIQUE.origine) {
  return `${origine}/c/${jeton}`;
}

export function prenomDe(nom) {
  return String(nom || "").trim().split(/\s+/)[0] || "";
}

// Fiche client avec un jeton (en crée un si elle n'en a pas).
export function avecJeton(fiche, jeton = nouveauJeton()) {
  return fiche.jeton ? fiche : { ...fiche, jeton };
}

function ligneSuivi(c, avisIds, maintenant) {
  const id = String(c.id);
  const etape = etapeDe(c);
  return {
    id,
    jour: jourDeCommande(c, maintenant) || "",
    date: c.date || "",
    etape,
    articles: (resumeServices(c) || c.serviceLabel || "").slice(0, 120),
    poids: Math.round((Number(c.poids) || 0) * 100) / 100,
    poidsEstime: c.poidsStatut === "estimated",
    total: c.total || 0,
    reste: resteAPayer(c),
    heurePromise: c.heureRetrait || "",
    livraison: c.livraison ? { type: c.livraison, statut: c.livraisonStatut || "" } : null,
    points: c.points || 0,
    remisLe: etape === "remis" && c.remisLe ? jourISO(c.remisLe) : "",
    avisDonne: avisIds.has(id) || noteClient(c) !== null,
  };
}

// Contenu de la fiche de suivi pour une entrée de listeClients (fiche + commandes, les plus récentes d'abord).
export function contenuSuivi(entree, { avisIds = new Set(), paiement = {}, maintenant = new Date() } = {}) {
  const fiche = entree.fiche || {};
  const cmds = entree.commandes || [];
  const enCours = cmds.filter((c) => etapeDe(c) !== "remis");
  const remises = cmds.filter((c) => etapeDe(c) === "remis").slice(0, MAX_REMISES);
  const commandes = [...enCours, ...remises].map((c) => ligneSuivi(c, avisIds, maintenant));
  return {
    v: VERSION_SUIVI,
    prenom: prenomDe(fiche.nom || entree.nom),
    codeParrainage: fiche.codeClient || entree.codeClient || "",
    points: fiche.points || 0,
    paiement: { flooz: paiement.flooz || FLOOZ_DEFAUT, tmoney: paiement.tmoney || TMONEY_DEFAUT },
    ids: commandes.map((c) => c.id),
    commandes,
  };
}

// Empreinte courte et stable d'un contenu : sert à savoir s'il faut réécrire la fiche.
export function empreinte(contenu) {
  const s = JSON.stringify(contenu);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ k, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ k, 2246822519) >>> 0;
  }
  return h1.toString(36) + h2.toString(36);
}

// Fiches de suivi à écrire : celles des clients qui ont un jeton et dont le contenu a changé.
export function suivisAMettreAJour({ clients, commandes, avis = [], paiement = {}, maintenant = new Date() }) {
  const avisIds = new Set((avis || []).map((a) => String(a.id)));
  return listeClients(clients, commandes, maintenant)
    .filter((e) => e.fiche && estJeton(e.fiche.jeton))
    .map((e) => {
      const contenu = contenuSuivi(e, { avisIds, paiement, maintenant });
      return { fiche: e.fiche, jeton: e.fiche.jeton, contenu, hash: empreinte(contenu) };
    })
    .filter((s) => s.hash !== s.fiche.suiviHash);
}

// Avis reçus de l'appli client, pas encore recopiés dans leur commande.
// Ils vont dans "avisNote" : la "note" de l'atelier n'est jamais touchée.
export function avisACopier(commandes, avis) {
  const parId = new Map((commandes || []).map((c) => [String(c.id), c]));
  const res = [];
  (avis || []).forEach((a) => {
    const c = parId.get(String(a.id));
    const note = Math.round(Number(a.note));
    if (!c || !(note >= 1 && note <= 5) || typeof c.avisNote === "number") return;
    res.push({
      ...c,
      avisNote: note,
      avisCommentaire: String(a.commentaire || "").trim().slice(0, 500),
      avisLe: msDe(a.creeLe) || Date.now(),
    });
  });
  return res;
}

// Heure d'un champ "creeLe" : horodatage Firestore (vraie base) ou nombre (démo).
export function msDe(t) {
  if (!t) return 0;
  if (typeof t === "number") return t;
  if (typeof t.toMillis === "function") return t.toMillis();
  if (typeof t.seconds === "number") return t.seconds * 1000;
  return 0;
}
