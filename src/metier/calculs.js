// Calculs de prix, remises, parrainage et fidélité.
// Mêmes règles que l'ancien écran (NouvelleCommande, recalcCmd, getLevel dans App.js).
import { NIVEAUX, FRAIS_LIVRAISON_DEFAUT } from "./constantes";
import { chiffres, jourISO } from "./format";

export function estAuKilo(ligne) {
  return (ligne.type || "kg") === "kg";
}

// Montant d'une ligne : poids × prix au kilo, ou quantité × prix à la pièce.
export function montantLigne(l) {
  if (estAuKilo(l)) {
    const p = l.poids !== undefined && l.poids !== "" ? l.poids : l.qte;
    return Math.round((l.prix || 0) * (parseFloat(p) || 0));
  }
  return Math.round((l.prix || 0) * (parseInt(l.qte, 10) || 0));
}

export function sousTotal(lignes) {
  return (lignes || []).reduce((s, l) => s + montantLigne(l), 0);
}

export function poidsTotal(lignes) {
  return (lignes || []).reduce((s, l) => s + (estAuKilo(l) ? parseFloat(l.poids) || 0 : 0), 0);
}

// Lignes d'une commande (les très anciennes n'ont pas de panier).
export function lignesDe(c) {
  if (c.panier && c.panier.length > 0) return c.panier;
  return [
    {
      tarifId: c.tarifId,
      label: c.serviceLabel || "Service",
      prix: c.tarif || 0,
      type: c.tarifType || "kg",
      poids: c.poids || 0,
      qte: c.qte || 1,
      note: "",
    },
  ];
}

export function niveau(points) {
  return NIVEAUX.find((n) => points >= n.min && points <= n.max) || NIVEAUX[0];
}

export function promoActive(promos, jour = jourISO()) {
  return (promos || []).find((p) => {
    const actif = p.actif === true || p.actif === "true";
    if (!actif) return false;
    return (!p.dateDebut || p.dateDebut <= jour) && (!p.dateFin || p.dateFin >= jour);
  });
}

// Remise appliquée automatiquement : la meilleure entre la promo du moment
// et la remise du niveau de fidélité du client.
export function remiseAuto(client, promos, jour) {
  const fid = client ? niveau(client.points || 0).remise : 0;
  const promo = promoActive(promos, jour)?.remise || 0;
  return Math.max(fid, parseInt(promo, 10) || 0);
}

// Total d'un dépôt. Le parrainage donne 10 % au nouveau client, après la remise.
export function calculerTotal({ lignes, frais = 0, remisePct = 0, parrainage = false }) {
  const st = sousTotal(lignes);
  const remiseMontant = Math.round(((st + frais) * remisePct) / 100);
  const remiseParrainage = parrainage ? Math.round(((st + frais - remiseMontant) * 10) / 100) : 0;
  const total = Math.max(0, st + frais - remiseMontant - remiseParrainage);
  return { sousTotal: st, frais, remiseMontant, remiseParrainage, total, points: Math.floor(total / 100) };
}

// Recalcule une commande après correction du poids réel ou des frais de livraison.
// Repris de recalcCmd (App.js) : une réduction de parrainage déjà accordée est conservée.
export function recalculer(c, { nouveauPoids, frais } = {}) {
  const fraisAvant = c.livraison ? c.livraisonFrais || c.fraisLiv || FRAIS_LIVRAISON_DEFAUT : 0;
  const fr = frais !== undefined ? frais : fraisAvant;
  const avecPanier = c.panier && c.panier.length > 0;
  let panier = avecPanier ? c.panier.map((l) => ({ ...l })) : null;
  let sAvant;
  let s;
  let poids = c.poids;
  if (!panier) {
    const calc = (pd) =>
      c.tarifType === "unite"
        ? Math.round((c.tarif || 0) * (parseInt(c.qte, 10) || 1))
        : Math.round((parseFloat(pd) || 0) * (c.tarif || 0));
    sAvant = calc(c.poids);
    if (nouveauPoids !== undefined) poids = nouveauPoids;
    s = calc(poids);
  } else {
    sAvant = sousTotal(panier);
    if (nouveauPoids !== undefined) {
      const idx = panier.map((l, i) => (estAuKilo(l) ? i : -1)).filter((i) => i >= 0);
      if (idx.length === 1) panier[idx[0]].poids = nouveauPoids;
      else if (idx.length > 1) {
        const ancien = idx.reduce((a, i) => a + (parseFloat(panier[i].poids) || 0), 0);
        idx.forEach((i, k) => {
          panier[i].poids =
            ancien > 0
              ? Math.round(((parseFloat(panier[i].poids) || 0) / ancien) * nouveauPoids * 100) / 100
              : k === 0
              ? nouveauPoids
              : 0;
        });
      }
    }
    s = sousTotal(panier);
    poids = poidsTotal(panier);
  }
  const remAvant = Math.round(((sAvant + fraisAvant) * (c.remise || 0)) / 100);
  const ajust = Math.max(0, sAvant + fraisAvant - remAvant - (c.total || 0));
  const rem = Math.round(((s + fr) * (c.remise || 0)) / 100);
  const total = Math.max(0, s + fr - rem - ajust);
  return { ...c, ...(panier ? { panier } : {}), poids, total, points: Math.floor(total / 100) };
}

// Recherche d'un client par téléphone (8 derniers chiffres) puis par nom exact.
export function trouverClient(clients, { nom, tel }) {
  const t = chiffres(tel).slice(-8);
  if (t.length === 8) {
    const parTel = (clients || []).find((c) => chiffres(c.tel).slice(-8) === t);
    if (parTel) return parTel;
  }
  const n = String(nom || "").trim().toLowerCase();
  if (!n) return null;
  return (clients || []).find((c) => String(c.nom || "").trim().toLowerCase() === n) || null;
}

// Recherche libre pour les suggestions (nom, téléphone ou code client).
export function chercherClients(clients, texte, max = 6) {
  const q = String(texte || "").trim().toLowerCase();
  if (q.length < 2) return [];
  const qChiffres = chiffres(q);
  return (clients || [])
    .filter(
      (c) =>
        String(c.nom || "").toLowerCase().includes(q) ||
        (qChiffres.length >= 3 && chiffres(c.tel).includes(qChiffres)) ||
        String(c.codeClient || "").toLowerCase() === q
    )
    .slice(0, max);
}

export function codeClient(nom, tel) {
  return "CLI-" + String(nom).trim().toUpperCase().slice(0, 3) + (chiffres(tel) || "0000").slice(-4);
}

export function recompensesDisponibles(client, rewards) {
  if (!client) return [];
  return (rewards || []).filter((r) => (client.points || 0) >= r.pts);
}
