// Paiements (avec acompte), caisse du jour et clôture.
import { dateCourte, jourISO, dateDeJourISO } from "./format";

// Liste des paiements d'une commande. Les anciennes commandes n'ont qu'un
// indicateur "paiementConfirme" : on les considère payées en une fois.
export function paiementsDe(c) {
  if (Array.isArray(c.paiements) && c.paiements.length > 0) return c.paiements;
  if (c.paiementConfirme) {
    return [{ montant: c.total || 0, mode: c.paiement || "cash", ts: c.payeLe || null, ancien: true }];
  }
  return [];
}

export function dejaPaye(c) {
  return paiementsDe(c).reduce((s, p) => s + (p.montant || 0), 0);
}

export function resteAPayer(c) {
  if (c.paiementConfirme && !(Array.isArray(c.paiements) && c.paiements.length > 0)) return 0;
  return Math.max(0, (c.total || 0) - dejaPaye(c));
}

export function estPaye(c) {
  return resteAPayer(c) === 0;
}

// Ajoute un paiement. "paiementConfirme" et "paiement" restent remplis pour
// l'ancien écran gérant et l'appli client.
export function ajouterPaiement(c, { montant, mode, par, ts = Date.now() }) {
  const m = Math.round(Number(montant) || 0);
  if (m <= 0) return c;
  const existants = Array.isArray(c.paiements) ? c.paiements : [];
  const paiements = [...existants, { montant: m, mode, ts, par: par || "" }];
  const total = paiements.reduce((s, p) => s + p.montant, 0);
  const complet = total >= (c.total || 0);
  return {
    ...c,
    paiements,
    paiement: mode,
    paiementConfirme: complet,
    ...(complet ? { payeLe: ts } : {}),
  };
}

// Après un changement de total (poids réel confirmé…), remet l'état de paiement d'aplomb.
export function majEtatPaiement(c) {
  if (!Array.isArray(c.paiements) || c.paiements.length === 0) return c;
  const total = c.paiements.reduce((s, p) => s + (p.montant || 0), 0);
  return { ...c, paiementConfirme: total >= (c.total || 0) };
}

// Tous les encaissements d'un jour donné ("AAAA-MM-JJ"), d'après la date du paiement.
// Pour les anciennes commandes sans date de paiement, on garde l'ancienne règle
// (commande du jour marquée payée).
export function encaissementsDuJour(commandes, jour = jourISO()) {
  const courte = dateCourte(dateDeJourISO(jour));
  const res = [];
  (commandes || []).forEach((c) => {
    if (Array.isArray(c.paiements) && c.paiements.length > 0) {
      c.paiements.forEach((p) => {
        if (p.ts && jourISO(p.ts) === jour) {
          res.push({ cmdId: c.id, client: c.client, montant: p.montant, mode: p.mode, ts: p.ts, par: p.par });
        }
      });
    } else if (c.paiementConfirme) {
      const duJour = c.payeLe ? jourISO(c.payeLe) === jour : c.date === courte;
      if (duJour) {
        res.push({ cmdId: c.id, client: c.client, montant: c.total || 0, mode: c.paiement || "cash", ts: c.payeLe || c.createdAt || null, par: c.employeNom || "" });
      }
    }
  });
  return res.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

export function totauxParMode(encaissements) {
  const t = { cash: 0, flooz: 0, tmoney: 0, total: 0 };
  encaissements.forEach((e) => {
    const m = t[e.mode] !== undefined ? e.mode : "cash";
    t[m] += e.montant || 0;
    t.total += e.montant || 0;
  });
  return t;
}

// Dépenses d'un jour. Les anciennes n'ont que la date courte ("4 déc.").
export function depensesDuJour(depenses, jour = jourISO()) {
  const courte = dateCourte(dateDeJourISO(jour));
  return (depenses || []).filter((d) => (d.dateISO ? d.dateISO === jour : d.date === courte));
}

// Clôture : on compte les espèces. Les dépenses du jour sont payées en espèces.
// "montantCompte" est rempli pour que l'ancien écran affiche le même écart
// (il calcule montantCompte − encaisse).
export function calculerCloture({ totaux, totalDepenses, especesComptees }) {
  const especesAttendues = totaux.cash - totalDepenses;
  const compte = Math.round(Number(especesComptees) || 0);
  const ecart = compte - especesAttendues;
  return {
    especesAttendues,
    especesComptees: compte,
    ecart,
    montantCompte: compte + totaux.flooz + totaux.tmoney + totalDepenses,
  };
}
