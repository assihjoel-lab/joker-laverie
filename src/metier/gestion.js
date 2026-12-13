// Calculs du côté gérant (tableau de bord, argent, corrections), sans écran.
// Toutes les sommes d'argent comptent par DATE DE PAIEMENT, comme la caisse employé.
import { jourISO, dateDeJourISO, joursEntre } from "./format";
import { FRAIS_LIVRAISON_DEFAUT } from "./constantes";
import { apresFermeture } from "./horaires";
import { etapeDe, ETAPES_ATELIER } from "./etapes";
import { lignesDe, sousTotal, poidsTotal, estAuKilo } from "./calculs";
import { paiementsDe, majEtatPaiement, encaissementsDuJour } from "./paiements";
import { resumeServices } from "./commandes";

export const GERANT = { id: "gerant", nom: "Gérant", emoji: "🧑🏾‍💼" };
export const OBJECTIF_DEFAUT = 50000;

// ── Dates ──

// "AAAA-MM" du jour donné.
export function moisDe(d = new Date()) {
  return jourISO(d).slice(0, 7);
}

export function moisPrecedent(mois) {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(a, m - 2, 1);
  return moisDe(d);
}

export function moisSuivant(mois) {
  const [a, m] = mois.split("-").map(Number);
  return moisDe(new Date(a, m, 1));
}

export function labelMois(mois) {
  const [a, m] = mois.split("-").map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}

// Jours "AAAA-MM-JJ" d'un mois (jusqu'au jour "dernier" inclus si donné).
export function joursDuMois(mois, dernier) {
  const [a, m] = mois.split("-").map(Number);
  const nb = new Date(a, m, 0).getDate();
  const fin = Math.min(nb, dernier || nb);
  const res = [];
  for (let j = 1; j <= fin; j++) res.push(`${mois}-${String(j).padStart(2, "0")}`);
  return res;
}

export function decalerJour(jour, n) {
  const d = dateDeJourISO(jour);
  d.setDate(d.getDate() + n);
  return jourISO(d);
}

// Les n derniers jours, du plus ancien au plus récent (le dernier = "jusqua").
export function derniersJours(n, jusqua = jourISO()) {
  const res = [];
  for (let i = n - 1; i >= 0; i--) res.push(decalerJour(jusqua, -i));
  return res;
}

// Les anciennes données n'ont que la date courte ("4 déc.") : on retrouve le jour,
// en prenant l'année en cours (ou la précédente si la date serait dans le futur).
let moisCourts = null;
export function jourDeDateCourte(texte, maintenant = new Date()) {
  if (!texte || typeof texte !== "string") return null;
  if (!moisCourts) {
    moisCourts = {};
    for (let m = 0; m < 12; m++) {
      const lib = new Date(2000, m, 4).toLocaleDateString("fr-FR", { month: "short" });
      moisCourts[lib.toLowerCase()] = m;
    }
  }
  const [jStr, ...reste] = texte.trim().split(" ");
  const j = parseInt(jStr, 10);
  const m = moisCourts[reste.join(" ").toLowerCase()];
  if (!j || m === undefined) return null;
  let d = new Date(maintenant.getFullYear(), m, j);
  if (d.getTime() - maintenant.getTime() > 2 * 86400000) d = new Date(maintenant.getFullYear() - 1, m, j);
  return jourISO(d);
}

// ── Argent ──

// Tous les encaissements, chacun avec son jour de paiement. Même règle que
// encaissementsDuJour (paiements.js), mais en un seul passage pour les mois et graphiques.
export function tousLesEncaissements(commandes, maintenant = new Date()) {
  const res = [];
  (commandes || []).forEach((c) => {
    if (Array.isArray(c.paiements) && c.paiements.length > 0) {
      c.paiements.forEach((p) => {
        if (p.ts) res.push({ jour: jourISO(p.ts), cmdId: c.id, client: c.client, codeClient: c.codeClient || "", montant: p.montant || 0, mode: p.mode, ts: p.ts, par: p.par });
      });
    } else if (c.paiementConfirme) {
      const jour = c.payeLe ? jourISO(c.payeLe) : c.createdAt ? jourISO(c.createdAt) : jourDeDateCourte(c.date, maintenant);
      if (jour) res.push({ jour, cmdId: c.id, client: c.client, codeClient: c.codeClient || "", montant: c.total || 0, mode: c.paiement || "cash", ts: c.payeLe || c.createdAt || null, par: c.employeNom || "" });
    }
  });
  return res;
}

export function jourDeDepense(d, maintenant = new Date()) {
  return d.dateISO || (d.ts ? jourISO(d.ts) : jourDeDateCourte(d.date, maintenant));
}

// Encaissé et dépenses pour chaque jour demandé.
export function argentParJour(commandes, depenses, jours, maintenant = new Date()) {
  const parJour = {};
  jours.forEach((j) => (parJour[j] = { jour: j, encaisse: 0, cash: 0, flooz: 0, tmoney: 0, depenses: 0 }));
  tousLesEncaissements(commandes, maintenant).forEach((e) => {
    const t = parJour[e.jour];
    if (!t) return;
    t.encaisse += e.montant;
    const m = t[e.mode] !== undefined ? e.mode : "cash";
    t[m] += e.montant;
  });
  (depenses || []).forEach((d) => {
    const t = parJour[jourDeDepense(d, maintenant)];
    if (t) t.depenses += d.montant || 0;
  });
  return jours.map((j) => parJour[j]);
}

function jourDeCommande(c, maintenant) {
  return c.createdAt ? jourISO(c.createdAt) : jourDeDateCourte(c.date, maintenant);
}

// Résumé d'un mois, jusqu'au jour "dernier" du mois si donné (pour comparer à date égale).
export function resumeMois(commandes, depenses, mois, dernier, maintenant = new Date()) {
  const jours = joursDuMois(mois, dernier);
  const lignes = argentParJour(commandes, depenses, jours, maintenant);
  const encaisse = lignes.reduce((s, l) => s + l.encaisse, 0);
  const totalDepenses = lignes.reduce((s, l) => s + l.depenses, 0);
  const premier = jours[0];
  const fin = jours[jours.length - 1];
  const nbCommandes = (commandes || []).filter((c) => {
    const j = jourDeCommande(c, maintenant);
    return j && j >= premier && j <= fin;
  }).length;
  return { mois, jours: lignes, encaisse, depenses: totalDepenses, reste: encaisse - totalDepenses, nbCommandes };
}

// Ce mois-ci jusqu'à aujourd'hui, comparé au mois dernier jusqu'au même jour.
export function comparaisonMois(commandes, depenses, maintenant = new Date()) {
  const mois = moisDe(maintenant);
  const jour = maintenant.getDate();
  const actuel = resumeMois(commandes, depenses, mois, jour, maintenant);
  const avant = resumeMois(commandes, depenses, moisPrecedent(mois), jour, maintenant);
  const evolution = avant.encaisse > 0 ? Math.round(((actuel.encaisse - avant.encaisse) / avant.encaisse) * 100) : null;
  return { actuel, avant, evolution };
}

// Meilleurs clients d'une période, d'après ce qu'ils ont payé.
export function meilleursClients(commandes, debut, fin, n = 5, maintenant = new Date()) {
  const parClient = {};
  tousLesEncaissements(commandes, maintenant).forEach((e) => {
    if (e.jour < debut || e.jour > fin) return;
    const cle = e.codeClient || String(e.client || "").trim().toLowerCase();
    if (!cle) return;
    const t = parClient[cle] || (parClient[cle] = { cle, client: e.client, total: 0, commandes: new Set() });
    t.total += e.montant;
    t.commandes.add(e.cmdId);
  });
  return Object.values(parClient)
    .map((t) => ({ cle: t.cle, client: t.client, total: t.total, nb: t.commandes.size }))
    .sort((a, b) => b.total - a.total)
    .slice(0, n);
}

// L'objectif a parfois été enregistré comme { montant } par l'ancien code.
export function objectifEnNombre(v, defaut = OBJECTIF_DEFAUT) {
  if (typeof v === "number" && v > 0) return v;
  if (v && typeof v === "object" && Number(v.montant) > 0) return Number(v.montant);
  const n = parseInt(v, 10);
  return n > 0 ? n : defaut;
}

export function ecartDe(cloture) {
  if (!cloture) return 0;
  if (cloture.ecart !== undefined) return cloture.ecart;
  return (cloture.montantCompte || 0) - (cloture.encaisse || 0);
}

export function clotureDu(clotures, jour) {
  return (clotures || []).find((c) => c.dateISO === jour || c.id === "clo_" + jour) || null;
}

// Clôture faite ou corrigée par le gérant. L'ancienne version est gardée dans "corrections".
export function clotureCorrigee(ancienne, nouvelle, par, ts = Date.now()) {
  if (!ancienne) return { ...nouvelle, faitePar: par };
  const { corrections, ...avant } = ancienne;
  return {
    ...ancienne,
    ...nouvelle,
    corrections: [...(corrections || []), { ...avant, corrigeLe: ts, corrigePar: par }],
  };
}

// ── Employés ──

function estRemise(entree) {
  return entree.type === "statut" && /→\s*Remis/.test(entree.detail || "");
}

// Activité de chaque employé un jour donné, d'après le journal (le gérant n'y figure pas).
export function activiteDuJour(journal, jour = jourISO()) {
  const parEmp = {};
  (journal || []).forEach((e) => {
    if (!e.ts || jourISO(e.ts) !== jour) return;
    if (e.employeId === GERANT.id) return;
    const cle = e.employeId || e.employeNom || "?";
    const t =
      parEmp[cle] ||
      (parEmp[cle] = { cle, employeId: e.employeId || null, nom: e.employeNom || "?", premiere: e.ts, derniere: e.ts, nb: 0, depots: 0, remises: 0, encaissements: 0 });
    t.nb += 1;
    t.premiere = Math.min(t.premiere, e.ts);
    t.derniere = Math.max(t.derniere, e.ts);
    if (e.type === "commande") t.depots += 1;
    if (e.type === "paiement") t.encaissements += 1;
    if (estRemise(e)) t.remises += 1;
  });
  return Object.values(parEmp).sort((a, b) => b.derniere - a.derniere);
}

export function dernieresActions(journal, n = 5) {
  return [...(journal || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, n);
}

// Actions qui doivent attirer l'œil du gérant.
export const TYPES_SENSIBLES = ["suppression", "correction_paiement", "remise_sans_paiement", "poids", "modif_commande", "correction_cloture"];
export function estSensible(entree) {
  return TYPES_SENSIBLES.includes(entree.type) || /SANS PAIEMENT/.test(entree.detail || "");
}

// ── Commandes ──

export function compteParEtape(commandes) {
  const t = {};
  ETAPES_ATELIER.forEach((e) => (t[e.id] = 0));
  (commandes || []).forEach((c) => {
    const e = etapeDe(c);
    if (t[e] !== undefined) t[e] += 1;
  });
  return t;
}

export function stockBas(produits) {
  return (produits || []).filter((p) => (Number(p.seuil) || 0) > 0 && (Number(p.stock) || 0) <= Number(p.seuil));
}

// ── Alertes de l'accueil gérant ──
// cible : { onglet } pour ouvrir un écran, { fiche } pour ouvrir une commande.
export function alertesGerant({ commandes, journal, clotures, produits, taches = [] }, maintenant = new Date()) {
  const a = [];
  const now = maintenant.getTime();
  const aujourdhui = jourISO(maintenant);
  const hier = decalerJour(aujourdhui, -1);
  const encJour = (jour) => encaissementsDuJour(commandes, jour);

  // Clôtures : pas faites, ou avec un écart.
  const cloJour = clotureDu(clotures, aujourdhui);
  const cloHier = clotureDu(clotures, hier);
  if (!cloJour && apresFermeture(maintenant) && encJour(aujourdhui).length > 0) {
    a.push({ cle: "clo-jour", niveau: "orange", icone: "🔓", titre: "Caisse pas encore clôturée ce soir", detail: "L'employé doit compter les espèces.", cible: { onglet: "argent" } });
  }
  if (!cloHier && encJour(hier).length > 0) {
    a.push({ cle: "clo-hier", niveau: "orange", icone: "🔓", titre: "La caisse d'hier n'a pas été clôturée", detail: "Tu peux la clôturer toi-même dans Argent.", cible: { onglet: "argent", jour: hier } });
  }
  [
    [cloJour, "aujourd'hui", aujourdhui],
    [cloHier, "hier", hier],
  ].forEach(([clo, quandTexte, jour]) => {
    const ecart = ecartDe(clo);
    if (clo && ecart !== 0) {
      a.push({
        cle: "ecart-" + jour,
        niveau: "rouge",
        icone: "⚠️",
        titre: `Écart de caisse ${quandTexte} : ${ecart > 0 ? "+" : "−"}${Math.abs(ecart).toLocaleString("fr-FR")} F`,
        detail: (clo.employeNom ? clo.employeNom + " · " : "") + (clo.note || "Pas d'explication"),
        cible: { onglet: "argent", jour },
      });
    }
    // Argent reçu après la clôture : il n'est pas dans le comptage.
    if (clo && clo.createdAt) {
      const apres = encJour(jour).filter((e) => e.ts && e.ts > clo.createdAt);
      const total = apres.reduce((s, e) => s + e.montant, 0);
      if (total > 0) {
        a.push({ cle: "apres-" + jour, niveau: "orange", icone: "💰", titre: `${total.toLocaleString("fr-FR")} F reçus après la clôture (${quandTexte})`, detail: "Cet argent n'est pas dans le comptage du soir.", cible: { onglet: "argent", jour } });
      }
    }
  });

  // Linge rendu sans paiement ces 2 derniers jours.
  (commandes || []).forEach((c) => {
    if (c.remiseSansPaiement && c.remisLe && now - c.remisLe < 2 * 86400000) {
      a.push({ cle: "sanspaie-" + c.id, niveau: "rouge", icone: "🤝", titre: `Rendu sans paiement : ${c.id}`, detail: `${c.client}${c.remisPar ? " · par " + c.remisPar : ""} · « ${c.remiseSansPaiement} »`, cible: { fiche: c.id } });
    }
  });

  // Suppressions faites par quelqu'un d'autre que le gérant (2 derniers jours).
  (journal || []).forEach((e) => {
    if (e.type === "suppression" && e.employeId !== GERANT.id && e.ts && now - e.ts < 2 * 86400000) {
      a.push({ cle: "suppr-" + (e.id || e.ts), niveau: "rouge", icone: "🗑️", titre: "Commande supprimée", detail: `${e.employeNom || "?"} · ${e.detail || ""}`, cible: { onglet: "gestion", rubrique: "journal" } });
    }
  });

  // Commandes en retard et livraisons à organiser (regroupées).
  const retards = taches.filter((t) => t.type === "retard");
  if (retards.length > 0) {
    a.push({ cle: "retards", niveau: "orange", icone: "⏰", titre: `${retards.length} commande${retards.length > 1 ? "s" : ""} en retard`, detail: retards.slice(0, 3).map((t) => t.c.id).join(", "), cible: { onglet: "atelier" } });
  }
  const livraisons = taches.filter((t) => t.type === "livraison");
  if (livraisons.length > 0) {
    a.push({ cle: "livraisons", niveau: "orange", icone: "🛵", titre: `${livraisons.length} livraison${livraisons.length > 1 ? "s" : ""} à organiser`, detail: livraisons.slice(0, 3).map((t) => t.c.client).join(", "), cible: livraisons.length === 1 ? { fiche: livraisons[0].c.id } : { onglet: "atelier" } });
  }

  // Stock bas.
  const bas = stockBas(produits);
  if (bas.length > 0) {
    a.push({ cle: "stock", niveau: "orange", icone: "📦", titre: `Stock bas : ${bas.map((p) => p.nom).join(", ")}`, detail: "À racheter bientôt.", cible: { onglet: "gestion", rubrique: "stock" } });
  }

  const ordre = { rouge: 0, orange: 1 };
  return a.sort((x, y) => ordre[x.niveau] - ordre[y.niveau]);
}

// ── Corrections réservées au gérant ──

// Commande modifiée (client, articles, livraison, remise). Les paiements déjà reçus sont gardés.
// Une réduction déjà accordée hors remise % (parrainage, cadeau) est conservée en montant.
export function commandeModifiee(c, { client, tel, note, lignes, livraison, adresse, frais, remisePct }, par, ts = Date.now()) {
  const avantLignes = lignesDe(c);
  const fraisAvant = c.livraison ? Number(c.livraisonFrais ?? c.fraisLiv ?? FRAIS_LIVRAISON_DEFAUT) || 0 : 0;
  const stAvant = sousTotal(avantLignes);
  const remAvant = Math.round(((stAvant + fraisAvant) * (c.remise || 0)) / 100);
  const ajust = Math.max(0, stAvant + fraisAvant - remAvant - (c.total || 0));

  const panier = lignes.map((l) => ({
    ...l,
    prix: Math.round(Number(l.prix) || 0),
    type: estAuKilo(l) ? "kg" : "unite",
    poids: estAuKilo(l) ? parseFloat(l.poids) || 0 : 0,
    qte: estAuKilo(l) ? 1 : parseInt(l.qte, 10) || 1,
  }));
  const fr = livraison ? Math.round(Number(frais) || 0) : 0;
  const pct = Math.min(100, Math.max(0, Number(remisePct) || 0));
  const st = sousTotal(panier);
  const rem = Math.round(((st + fr) * pct) / 100);
  const total = Math.max(0, st + fr - rem - ajust);

  const nouvelleLivraison = livraison || null;
  const premier = panier[0] || {};
  let maj = {
    ...c,
    client: String(client ?? c.client).trim() || c.client,
    tel: String(tel ?? c.tel ?? "").trim(),
    note: note ?? c.note ?? "",
    panier,
    poids: poidsTotal(panier),
    tarifId: premier.tarifId ?? c.tarifId ?? null,
    tarif: premier.prix || 0,
    tarifType: premier.type || "kg",
    total,
    points: Math.floor(total / 100),
    remise: pct,
    livraison: nouvelleLivraison,
    adresse: nouvelleLivraison ? adresse ?? c.adresse ?? "" : "",
    fraisLiv: fr,
    livraisonFrais: fr,
  };
  if (!nouvelleLivraison) {
    maj.livraisonStatut = null;
  } else if (!c.livraison) {
    maj.livraisonStatut = "pending";
  }
  const resume = resumeModification(c, maj);
  maj.modifs = [...(c.modifs || []), { ts, par: par || "", resume }];
  maj = majEtatPaiement(maj);
  return { commande: maj, resume };
}

export function resumeModification(avant, apres) {
  const r = [];
  if (avant.client !== apres.client) r.push(`client « ${avant.client} » → « ${apres.client} »`);
  if ((avant.tel || "") !== (apres.tel || "")) r.push("téléphone modifié");
  if (resumeServices(avant) !== resumeServices(apres) || sousTotal(lignesDe(avant)) !== sousTotal(apres.panier)) r.push("articles modifiés");
  if ((avant.livraison || null) !== (apres.livraison || null)) r.push("livraison modifiée");
  if ((avant.remise || 0) !== (apres.remise || 0)) r.push(`remise ${avant.remise || 0} % → ${apres.remise || 0} %`);
  if ((avant.note || "") !== (apres.note || "")) r.push("note modifiée");
  if ((avant.total || 0) !== (apres.total || 0)) r.push(`total ${(avant.total || 0).toLocaleString("fr-FR")} F → ${(apres.total || 0).toLocaleString("fr-FR")} F`);
  return r.join(", ") || "aucun changement";
}

// Retire un paiement saisi par erreur. Il est gardé dans "paiementsAnnules" pour la trace.
export function paiementRetire(c, index, raison, par, ts = Date.now()) {
  const liste = paiementsDe(c);
  const p = liste[index];
  if (!p) return c;
  const annule = { ...p, annuleLe: ts, annulePar: par || "", raison: raison || "" };
  const restants = (Array.isArray(c.paiements) && c.paiements.length > 0 ? c.paiements : []).filter((_, i) => i !== index);
  const paye = restants.reduce((s, x) => s + (x.montant || 0), 0);
  const complet = restants.length > 0 && paye >= (c.total || 0);
  const maj = {
    ...c,
    paiements: restants,
    paiementsAnnules: [...(c.paiementsAnnules || []), annule],
    paiementConfirme: complet,
    paiement: restants.length > 0 ? restants[restants.length - 1].mode : c.paiement,
  };
  // null plutôt que supprimé : l'enregistrement fusionne les champs, un champ absent resterait en base.
  if (!complet) maj.payeLe = null;
  return maj;
}

// Fiche client après la suppression d'une commande saisie par erreur.
export function clientApresSuppression(client, c) {
  if (!client) return null;
  const garde = (h) => h.id !== c.id;
  return {
    ...client,
    commandes: (client.commandes || []).filter(garde),
    historique: (client.historique || []).filter(garde),
    totalDepense: Math.max(0, (client.totalDepense || 0) - (c.total || 0)),
    points: Math.max(0, (client.points || 0) - (c.points || 0)),
  };
}

// Durée lisible depuis un instant ("depuis 3 j").
export function depuisJours(ts, maintenant = new Date()) {
  return ts ? joursEntre(ts, maintenant) : null;
}
