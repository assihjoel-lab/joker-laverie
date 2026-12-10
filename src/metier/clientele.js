// Calculs du côté gérant pour les clients, la fidélité, les avis et les factures, sans écran.
import { jourISO, dateDeJourISO, joursEntre, chiffres } from "./format";
import { codeClient } from "./calculs";
import { etapeDe } from "./etapes";
import { dejaPaye } from "./paiements";
import { resumeServices, noteClient, commentaireClient } from "./commandes";
import { jourDeDateCourte, decalerJour } from "./gestion";

// Jour ("AAAA-MM-JJ") où la commande a été déposée.
export function jourDeCommande(c, maintenant = new Date()) {
  if (c.createdAt) return jourISO(c.createdAt);
  return jourDeDateCourte(c.date, maintenant);
}

const tel8 = (t) => {
  const n = chiffres(t);
  return n.length >= 8 ? n.slice(-8) : "";
};
const nomCle = (n) => String(n || "").trim().toLowerCase();

function plusRecente(a, b) {
  return (b.createdAt || 0) - (a.createdAt || 0) || String(b.id || "").localeCompare(String(a.id || ""));
}

// ── Liste des clients ──

// Une entrée par client : la fiche enregistrée (s'il y en a une) et ses commandes.
// Les commandes sans fiche (anciennes données) forment leur propre entrée, regroupées par téléphone ou par nom.
export function listeClients(clients, commandes, maintenant = new Date()) {
  const entrees = [];
  const parId = {};
  const parCode = {};
  const parTel = {};
  const parNom = {};
  const indexer = (e) => {
    if (e.codeClient && !parCode[e.codeClient]) parCode[e.codeClient] = e;
    const t = tel8(e.tel);
    if (t && !parTel[t]) parTel[t] = e;
    const n = nomCle(e.nom);
    if (n && !parNom[n]) parNom[n] = e;
  };

  (clients || []).forEach((f) => {
    const e = {
      cle: f.id,
      fiche: f,
      nom: f.nom || "Sans nom",
      tel: f.tel && f.tel !== "—" ? f.tel : "",
      codeClient: f.codeClient || "",
      points: f.points || 0,
      source: f.source || "",
      commandes: [],
    };
    entrees.push(e);
    [...(f.commandes || []), ...(f.historique || [])].forEach((h) => {
      if (h && h.id && !parId[h.id]) parId[h.id] = e;
    });
    indexer(e);
  });

  (commandes || []).forEach((c) => {
    const t = tel8(c.tel);
    const parLeNom = parNom[nomCle(c.client)];
    let e =
      parId[c.id] ||
      (c.codeClient && parCode[c.codeClient]) ||
      (t && parTel[t]) ||
      (parLeNom && (!t || !tel8(parLeNom.tel)) ? parLeNom : null);
    if (!e) {
      e = {
        cle: "cmd_" + (t || nomCle(c.client) || c.id),
        fiche: null,
        nom: c.client || "Sans nom",
        tel: c.tel && c.tel !== "—" ? c.tel : "",
        codeClient: c.codeClient || "",
        points: 0,
        source: "",
        commandes: [],
      };
      entrees.push(e);
      indexer(e);
    }
    e.commandes.push(c);
  });

  return entrees
    .map((e) => {
      const cmds = e.commandes.slice().sort(plusRecente);
      const jours = cmds.map((c) => jourDeCommande(c, maintenant)).filter(Boolean).sort();
      const somme = cmds.reduce((s, c) => s + (c.total || 0), 0);
      const total = e.fiche && typeof e.fiche.totalDepense === "number" ? e.fiche.totalDepense : somme;
      return {
        ...e,
        commandes: cmds,
        nbCommandes: Math.max(cmds.length, (e.fiche?.commandes || []).length),
        totalDepense: total,
        derniereVisite: jours.length ? jours[jours.length - 1] : null,
        enCours: cmds.filter((c) => etapeDe(c) !== "remis").length,
      };
    })
    .sort((a, b) => (b.derniereVisite || "").localeCompare(a.derniereVisite || "") || b.totalDepense - a.totalDepense);
}

// Recherche par nom, téléphone ou code client. Sans texte : toute la liste.
export function filtrerClients(liste, texte) {
  const q = String(texte || "").trim().toLowerCase();
  if (!q) return liste || [];
  const qChiffres = chiffres(q);
  return (liste || []).filter(
    (e) =>
      nomCle(e.nom).includes(q) ||
      (qChiffres.length >= 3 && chiffres(e.tel).includes(qChiffres)) ||
      String(e.codeClient || "").toLowerCase().includes(q)
  );
}

// Clients pas revenus depuis `jours` jours (et sans linge en cours), les meilleurs d'abord.
export function clientsAbsents(liste, jours = 30, maintenant = new Date()) {
  return (liste || [])
    .filter((e) => e.derniereVisite && e.enCours === 0)
    .map((e) => ({ ...e, absentDepuis: joursEntre(dateDeJourISO(e.derniereVisite), maintenant) }))
    .filter((e) => e.absentDepuis >= jours)
    .sort((a, b) => b.totalDepense - a.totalDepense || b.absentDepuis - a.absentDepuis);
}

// ── Fidélité ──

// Ajoute (ou retire, si `delta` est négatif) des points, avec la raison dans l'historique du client.
// Le solde ne descend jamais sous 0 : l'historique note ce qui a vraiment changé.
export function pointsAjustes(fiche, delta, raison, date) {
  const avant = fiche.points || 0;
  const apres = Math.max(0, avant + (parseInt(delta, 10) || 0));
  return {
    ...fiche,
    points: apres,
    historique: [{ date, pts: apres - avant, desc: raison }, ...(fiche.historique || [])],
  };
}

// Fiche à créer pour un client qui n'en a pas encore (anciennes commandes seulement).
export function nouvelleFiche(entree, date, ts = Date.now()) {
  const historique = (entree.commandes || []).map((c) => ({ id: c.id, date: c.date, total: c.total, poids: c.poids, statut: c.statut, service: resumeServices(c) }));
  return {
    id: "cli_" + ts,
    nom: entree.nom,
    tel: entree.tel || "—",
    email: "",
    adresse: "",
    notes: "",
    points: 0,
    dateCreation: date,
    historique,
    commandes: historique,
    totalDepense: entree.totalDepense || 0,
    codeClient: entree.codeClient || codeClient(entree.nom, entree.tel),
    source: "",
  };
}

// Cadeau de fidélité tel qu'il est enregistré (même forme que l'ancien écran).
export function cadeauPropre({ id, label, desc, pts, emoji, type, valeur, color }, ts = Date.now()) {
  const r = {
    id: id || "r_" + ts,
    label: String(label || "").trim(),
    desc: String(desc || "").trim(),
    pts: Math.max(1, parseInt(pts, 10) || 0),
    emoji: emoji || "🎁",
    color: color || "#1A3EBD",
  };
  if (type === "remise") {
    r.type = "remise";
    r.valeur = Math.min(100, Math.max(1, parseInt(valeur, 10) || 0));
  } else if (type === "livraison") {
    r.type = "livraison";
  }
  return r;
}

// ── Promotions ──

// "active" (s'applique aujourd'hui), "a_venir", "finie" ou "arretee". Même règle que promoActive (calculs.js).
export function statutPromo(p, jour = jourISO()) {
  const actif = p.actif === true || p.actif === "true";
  if (!actif) return "arretee";
  if (p.dateFin && p.dateFin < jour) return "finie";
  if (p.dateDebut && p.dateDebut > jour) return "a_venir";
  return "active";
}

// Promotion telle qu'elle est enregistrée (mêmes champs que l'ancien écran).
export function promoPropre({ id, label, remise, dateDebut, dateFin, actif, cible, createdAt }, date, ts = Date.now()) {
  return {
    id: id || String(ts),
    label: String(label || "").trim(),
    remise: Math.min(100, Math.max(1, parseInt(remise, 10) || 0)),
    cible: cible || "tous",
    dateDebut: dateDebut || "",
    dateFin: dateFin || "",
    actif: actif === undefined ? true : actif === true || actif === "true",
    createdAt: createdAt || date,
  };
}

// ── Avis ──

// Avis laissés dans l'appli client : une note de 1 à 5 et un commentaire (voir noteClient).
// Une note en texte est une consigne pour l'atelier, pas un avis.
export function avisClients(commandes, maintenant = new Date()) {
  return (commandes || [])
    .filter((c) => {
      const n = noteClient(c);
      return n !== null && n >= 1 && n <= 5;
    })
    .map((c) => ({
      id: c.id,
      client: c.client,
      tel: c.tel || "",
      note: Math.round(noteClient(c)),
      commentaire: commentaireClient(c).trim(),
      date: c.date,
      jour: jourDeCommande(c, maintenant),
      createdAt: c.createdAt || 0,
    }))
    .sort((a, b) => (b.jour || "").localeCompare(a.jour || "") || plusRecente(a, b));
}

export function resumeAvis(avis) {
  const n = (avis || []).length;
  const parNote = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let somme = 0;
  (avis || []).forEach((a) => {
    parNote[a.note] = (parNote[a.note] || 0) + 1;
    somme += a.note;
  });
  return { n, moyenne: n ? Math.round((somme / n) * 10) / 10 : 0, parNote };
}

// ── Factures ──

export const PERIODES_FACTURES = [
  { id: "jour", label: "Aujourd'hui" },
  { id: "semaine", label: "7 jours" },
  { id: "mois", label: "Ce mois" },
  { id: "tout", label: "Tout" },
];

// Commandes déposées pendant la période, les plus récentes d'abord.
export function commandesDePeriode(commandes, periode, maintenant = new Date()) {
  const auj = jourISO(maintenant);
  const debut = periode === "jour" ? auj : periode === "semaine" ? decalerJour(auj, -6) : periode === "mois" ? auj.slice(0, 8) + "01" : null;
  return (commandes || [])
    .map((c) => ({ c, jour: jourDeCommande(c, maintenant) }))
    .filter((x) => !debut || (x.jour && x.jour >= debut && x.jour <= auj))
    .sort((a, b) => (b.jour || "").localeCompare(a.jour || "") || plusRecente(a.c, b.c))
    .map((x) => x.c);
}

// Recherche par nom, numéro de ticket, téléphone ou code client.
export function chercherCommandes(commandes, texte) {
  const q = String(texte || "").trim().toLowerCase();
  if (!q) return commandes || [];
  const qChiffres = chiffres(q);
  return (commandes || []).filter(
    (c) =>
      nomCle(c.client).includes(q) ||
      String(c.id || "").toLowerCase().includes(q) ||
      (qChiffres.length >= 3 && chiffres(c.tel).includes(qChiffres)) ||
      String(c.codeClient || "").toLowerCase().includes(q)
  );
}

export function totauxFactures(commandes) {
  const total = (commandes || []).reduce((s, c) => s + (c.total || 0), 0);
  const paye = (commandes || []).reduce((s, c) => s + dejaPaye(c), 0);
  return { nb: (commandes || []).length, total, paye, reste: Math.max(0, total - paye) };
}
