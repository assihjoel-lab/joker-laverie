// Création d'une commande et mises à jour liées (fiche client, parrain, cadeaux, tâches du jour).
import { DELAIS } from "./constantes";
import { horairesDu, prochaineOuverture } from "./horaires";
import { dateCourte, joursEntre, jourISO, quand, heure } from "./format";
import { calculerTotal, poidsTotal, codeClient as fabriquerCode, estAuKilo } from "./calculs";
import { ajouterPaiement, resteAPayer } from "./paiements";
import { etapeDe, estEnCours, dateEtape } from "./etapes";

// Heure promise pour un délai ("demain" = demain à l'ouverture, "2j" = dans 2 jours à l'ouverture).
// Une heure qui tombe boutique fermée (le soir, le dimanche…) passe à la prochaine ouverture.
export function heurePromise(delaiId, maintenant = new Date()) {
  const d = DELAIS.find((x) => x.id === delaiId) || DELAIS[2];
  if (d.id === "demain" || d.id === "2j") {
    const jour = new Date(maintenant);
    jour.setDate(jour.getDate() + (d.id === "demain" ? 1 : 2));
    jour.setHours(0, 0, 0, 0);
    return prochaineOuverture(jour);
  }
  const r = new Date(maintenant.getTime() + d.heures * 3600000);
  const h = horairesDu(r);
  const x = r.getHours() + r.getMinutes() / 60;
  if (h && x >= h.ouvre && x <= h.ferme) return r;
  return prochaineOuverture(r);
}

// Construit une commande compatible avec l'ancien écran et l'appli client.
export function construireCommande({
  id,
  client, // { nom, tel, codeClient }
  lignes, // [{ tarifId, label, prix, type, poids, qte, remarques, note }]
  nbPieces,
  pochesVerifiees,
  note,
  delai,
  livraison,
  adresse,
  fraisLiv,
  remisePct,
  parrainage,
  parrainCode,
  paiement, // { type: "maintenant" | "acompte" | "retrait", mode, montant }
  employe,
  maintenant = new Date(),
}) {
  const ts = maintenant.getTime();
  const frais = livraison ? Number(fraisLiv) || 0 : 0;
  const calc = calculerTotal({ lignes, frais, remisePct, parrainage });
  const panier = lignes.map((l) => ({
    tarifId: l.tarifId,
    label: l.label,
    prix: l.prix,
    type: estAuKilo(l) ? "kg" : "unite",
    poids: estAuKilo(l) ? parseFloat(l.poids) || 0 : 0,
    qte: estAuKilo(l) ? 1 : parseInt(l.qte, 10) || 1,
    note: l.note || "",
    remarques: l.remarques || [],
  }));
  const premier = panier[0] || {};
  const pret = heurePromise(delai, maintenant);
  const delaiInfo = DELAIS.find((x) => x.id === delai) || DELAIS[2];
  // Linge ramassé par un livreur : le poids est une estimation, à confirmer à la boutique.
  const poidsEstime = (livraison === "depot" || livraison === "les-deux") && panier.some((l) => l.type === "kg");
  const par = employe?.nom || "";
  let c = {
    id,
    client: client.nom.trim(),
    tel: (client.tel || "").trim(),
    codeClient: client.codeClient,
    employeId: employe?.id || null,
    employeNom: employe?.nom || null,
    note: note || "",
    panier,
    poids: poidsTotal(panier),
    qte: 1,
    poidsStatut: poidsEstime ? "estimated" : "confirmed",
    tarifId: premier.tarifId ?? null,
    tarif: premier.prix || 0,
    tarifType: premier.type || "kg",
    total: calc.total,
    points: calc.points,
    remise: remisePct || 0,
    remiseParrainage: calc.remiseParrainage || 0,
    parrainCode: parrainage ? parrainCode || "" : "",
    statut: "En cours",
    etape: "recu",
    etapes: [{ etape: "recu", ts, par }],
    date: dateCourte(maintenant),
    createdAt: ts,
    nbPieces: parseInt(nbPieces, 10) || 0,
    pochesVerifiees: !!pochesVerifiees,
    paiement: paiement?.mode || "cash",
    paiementConfirme: false,
    paiements: [],
    livraison: livraison || null,
    adresse: livraison ? adresse || "" : "",
    fraisLiv: frais,
    livraisonStatut: livraison ? "pending" : null,
    livreurNom: null,
    livreurTel: null,
    estimation: delaiInfo.id,
    heureRetrait: pret.toISOString(),
    dureeEstimee: delaiInfo.label,
  };
  if (paiement && paiement.type !== "retrait") {
    const montant = paiement.type === "maintenant" ? calc.total : Math.min(calc.total, Number(paiement.montant) || 0);
    c = ajouterPaiement(c, { montant, mode: paiement.mode, par, ts });
  }
  return c;
}

// Note du client (1 à 5) : l'avis de l'appli client, recopié dans "avisNote".
// Les très anciens avis étaient une "note" en nombre. Une "note" en texte est une consigne d'atelier.
export function noteClient(c) {
  if (typeof c?.avisNote === "number") return c.avisNote;
  if (typeof c?.note === "number") return c.note;
  return null;
}

export function commentaireClient(c) {
  if (typeof c?.avisNote === "number") return String(c.avisCommentaire || "");
  return typeof c?.note === "number" ? String(c.commentaire || "") : "";
}

export function resumeServices(c) {
  return (c.panier || []).map((l) => l.label).join(", ");
}

function entreeHistorique(c) {
  return { id: c.id, date: c.date, total: c.total, poids: c.poids, statut: c.statut, service: resumeServices(c) };
}

// Fiche client après un dépôt (création ou mise à jour). Les points sont ajoutés tout de suite.
export function clientApresDepot(existant, c, { nom, tel, source }) {
  const entree = entreeHistorique(c);
  if (existant) {
    return {
      ...existant,
      codeClient: existant.codeClient || c.codeClient,
      tel: existant.tel && existant.tel !== "—" ? existant.tel : tel || existant.tel,
      points: (existant.points || 0) + (c.points || 0),
      historique: [entree, ...(existant.historique || [])],
      commandes: [entree, ...(existant.commandes || [])],
      totalDepense: (existant.totalDepense || 0) + c.total,
    };
  }
  return {
    id: "cli_" + c.id,
    nom: nom.trim(),
    tel: (tel || "").trim() || "—",
    email: "",
    adresse: c.adresse || "",
    notes: "",
    points: c.points || 0,
    dateCreation: c.date,
    historique: [entree],
    commandes: [entree],
    totalDepense: c.total,
    codeClient: c.codeClient,
    source: source || "",
  };
}

export function parrainApresDepot(parrain, filleul, date) {
  return {
    ...parrain,
    points: (parrain.points || 0) + 20,
    historique: [{ date, pts: 20, desc: "Parrainage : " + filleul }, ...(parrain.historique || [])],
  };
}

export function codeClientPour(existant, nom, tel) {
  return existant?.codeClient || fabriquerCode(nom, tel);
}

// Client dont l'historique contient cette commande.
export function clientDeCommande(clients, c) {
  return (
    (clients || []).find((cl) => (cl.commandes || []).some((h) => h.id === c.id)) ||
    (clients || []).find((cl) => c.codeClient && cl.codeClient === c.codeClient) ||
    null
  );
}

// Met à jour la ligne de la commande dans l'historique du client (statut, total…).
export function clientApresChangement(client, c) {
  if (!client) return null;
  const maj = (h) => (h.id === c.id ? { ...h, statut: c.statut, total: c.total, poids: c.poids, service: resumeServices(c) || h.service } : h);
  return { ...client, commandes: (client.commandes || []).map(maj), historique: (client.historique || []).map(maj) };
}

// Cadeau de fidélité donné au client (même logique que l'écran Fidélité),
// appliqué à la commande en cours de remise.
export function appliquerCadeau(client, c, r, date) {
  const points = (client.points || 0) - r.pts;
  const clientMaj = {
    ...client,
    points,
    historique: [{ date, pts: -r.pts, desc: "Récompense: " + r.label }, ...(client.historique || [])],
    recompensesUtilisees: [{ id: r.id, label: r.label, date, pts: r.pts }, ...(client.recompensesUtilisees || [])],
  };
  let total = c.total;
  if (r.type === "remise" && r.valeur) total = Math.round(c.total * (1 - r.valeur / 100));
  else if (r.type === "livraison") total = Math.max(0, c.total - (c.fraisLiv || 0));
  const cmdMaj = {
    ...c,
    total,
    recompenseAppliquee: r.label,
    // Une note en nombre est l'avis du client : on la garde telle quelle.
    note: typeof c.note === "number" ? c.note : (c.note || "") + (c.note ? " · " : "") + "Récompense: " + r.label,
  };
  return { clientMaj, cmdMaj };
}

// ── Liste « À faire maintenant » de l'accueil ──
export function tachesAFaire(commandes, maintenant = new Date()) {
  const t = [];
  const now = maintenant.getTime();
  const aujourdhui = jourISO(maintenant);
  (commandes || []).forEach((c) => {
    const etape = etapeDe(c);
    if (etape === "remis") return;
    if (c.livraison && c.livraisonStatut === "pending") {
      t.push({ cle: c.id + "liv", type: "livraison", urgence: 1, c, titre: "Livraison à organiser", detail: c.adresse || "Adresse à demander" });
    }
    if (c.poidsStatut === "estimated") {
      t.push({ cle: c.id + "poids", type: "poids", urgence: 2, c, titre: "Peser le linge", detail: "Poids estimé, à confirmer" });
    }
    if (estEnCours(c) && c.heureRetrait) {
      const promis = new Date(c.heureRetrait).getTime();
      if (promis < now) {
        t.push({ cle: c.id + "retard", type: "retard", urgence: 0, c, titre: "En retard", detail: "Promis " + quand(promis, maintenant) });
      } else if (jourISO(promis) === aujourdhui) {
        t.push({ cle: c.id + "jour", type: "aujourdhui", urgence: 3, c, titre: "À finir aujourd'hui", detail: "Promis à " + heure(promis) });
      }
    }
    if (etape === "pret") {
      const depuis = dateEtape(c, "pret") || c.createdAt;
      const relanceRecente = c.relanceLe && joursEntre(c.relanceLe, now) < 2;
      if (depuis && joursEntre(depuis, now) >= 3 && !relanceRecente) {
        t.push({ cle: c.id + "relance", type: "relance", urgence: 4, c, titre: "Prêt depuis " + joursEntre(depuis, now) + " jours", detail: "Relancer le client" });
      }
    }
  });
  return t.sort((a, b) => a.urgence - b.urgence);
}

export function nonPayees(commandes) {
  return (commandes || []).filter((c) => etapeDe(c) !== "remis" && resteAPayer(c) > 0);
}
