// Données d'exemple pour le mode démo (inventées). Les dates sont calculées
// par rapport au moment où la démo est ouverte pour la première fois.
import { construireCommande, clientApresDepot } from "../metier/commandes";
import { allerA, infoEtape } from "../metier/etapes";
import { ajouterPaiement, encaissementsDuJour, totauxParMode, depensesDuJour, calculerCloture } from "../metier/paiements";
import { dateCourte, jourISO, dateDeJourISO } from "../metier/format";
import { codeClient } from "../metier/calculs";
import { labelMode } from "../metier/constantes";
import { suivisAMettreAJour, avisACopier } from "../metier/suivi";
import { demandeRamassage, demandeLivraison } from "../metier/demandes";

// Lien personnel de démo, toujours le même : /c/DemoAkossiwaSuiviJoker20, etc.
const jetonDemo = (nom) => ("Demo" + nom.split(" ")[0].normalize("NFD").replace(/[^A-Za-z]/g, "") + "SuiviJoker2026").slice(0, 24);

const TARIFS = [
  { id: 1, label: "Lavage + séchage + pliage", prix: 800, type: "kg" },
  { id: 2, label: "Lavage + repassage", prix: 1000, type: "kg" },
  { id: 3, label: "Repassage seul", prix: 700, type: "kg" },
  { id: 4, label: "Chemise (lavée repassée)", prix: 400, type: "unite" },
  { id: 5, label: "Costume 2 pièces", prix: 2500, type: "unite" },
  { id: 6, label: "Robe / boubou", prix: 1000, type: "unite" },
  { id: 7, label: "Couette / drap", prix: 2000, type: "unite" },
  { id: 8, label: "Service Xpress", prix: 200, type: "kg" },
];

const REWARDS = [
  { id: 1, label: "Lavage offert", desc: "1 cycle gratuit", pts: 100, emoji: "💧" },
  { id: 2, label: "-50% séchage", desc: "Prochain séchage", pts: 60, emoji: "🌀" },
  { id: 3, label: "Lessive offerte", desc: "1 dose premium", pts: 30, emoji: "🧴" },
  { id: 4, label: "Sac JOKER", desc: "Sac à linge", pts: 80, emoji: "👜" },
];

const CLIENTS = [
  { nom: "Akossiwa Mensah", tel: "+228 90 00 00 01", points: 140 },
  { nom: "Komi Agbeko", tel: "+228 90 00 00 02", points: 35 },
  { nom: "Hôtel Le Palmier", tel: "+228 90 00 00 03", points: 420 },
  { nom: "Yawa Dossou", tel: "+228 90 00 00 04", points: 12 },
  { nom: "Edem Kpodar", tel: "+228 90 00 00 05", points: 0 },
  { nom: "Afi Lawson", tel: "+228 90 00 00 06", points: 75 },
  // Ancien client, pas revenu depuis plus d'un mois (liste « Pas revenus »).
  { nom: "Kodjo Amegah", tel: "+228 90 00 00 07", points: 60, ancien: true },
];
const HABITUES = CLIENTS.filter((c) => !c.ancien);

// Comptes de démo (connexion avec le mot de passe "demo") : gerant@… et comptoir@….
// Tout autre e-mail donne un compte sans rôle, pour voir l'écran « pas d'accès ».
export const ROLES_DEMO = {
  "demo-gerant": { role: "gerant" },
  "demo-comptoir": { role: "comptoir" },
};

const SARA = { id: "emp_sara", nom: "Sara" };
const KOSSI = { id: "emp_kossi", nom: "Kossi" };

function ligne(tarifId, valeur, remarques = [], note = "") {
  const t = TARIFS.find((x) => x.id === tarifId);
  return t.type === "kg"
    ? { tarifId, label: t.label, prix: t.prix, type: "kg", poids: valeur, qte: 1, remarques, note }
    : { tarifId, label: t.label, prix: t.prix, type: "unite", poids: 0, qte: valeur, remarques, note };
}

export function donneesDemo(maintenant) {
  const now = maintenant.getTime();
  const H = 3600000;
  const il = (heures) => new Date(now - heures * H);
  const clients = {};
  const commandes = {};
  let n = 0;

  CLIENTS.forEach((c) => {
    const code = codeClient(c.nom, c.tel);
    clients["cli_" + code] = {
      id: "cli_" + code,
      nom: c.nom,
      tel: c.tel,
      email: "",
      adresse: "",
      notes: "",
      points: c.points,
      dateCreation: dateCourte(il(24 * 40)),
      historique: [],
      commandes: [],
      totalDepense: 0,
      codeClient: code,
      source: "bouche",
      // L'ancien client n'a pas encore de lien : il en reçoit un à l'ouverture de l'appli gérant.
      ...(c.ancien ? {} : { jeton: jetonDemo(c.nom) }),
    };
  });
  const clientDe = (nom) => Object.values(clients).find((c) => c.nom === nom);

  // Fabrique une commande, la fait avancer jusqu'à une étape, et l'ajoute à la fiche client.
  function commande({ nom, lignes, nbPieces, il: depuis, delai = "4h", paiement = { type: "retrait" }, etapes = [], employe = SARA, extra = {}, livraison = null, adresse = "" }) {
    n += 1;
    const cli = clientDe(nom);
    const quand = il(depuis);
    let c = construireCommande({
      id: "JK-" + String(n).padStart(3, "0"),
      client: { nom: cli.nom, tel: cli.tel, codeClient: cli.codeClient },
      lignes,
      nbPieces,
      pochesVerifiees: true,
      note: extra.note || "",
      delai,
      livraison,
      adresse,
      fraisLiv: livraison ? 500 : 0,
      remisePct: 0,
      parrainage: false,
      paiement,
      employe,
      maintenant: quand,
    });
    let t = quand.getTime();
    etapes.forEach((e) => {
      t += 1.5 * H;
      c = allerA(c, e.etape, (e.par || employe).nom, e.extra || {}, Math.min(t, now - 60000));
    });
    if (extra.payerALaRemise) {
      c = ajouterPaiement(c, { montant: c.total, mode: "cash", par: employe.nom, ts: Math.min(t, now - 60000) });
    }
    const { payerALaRemise, note, ...reste } = extra;
    c = { ...c, ...reste };
    commandes[c.id] = c;
    clients[cli.id] = clientApresDepot(clients[cli.id], { ...c }, { nom: cli.nom, tel: cli.tel });
    clients[cli.id].points = CLIENTS.find((x) => x.nom === nom).points;
  }

  // ── Un mois d'historique (commandes déjà rendues et payées), pour l'Argent et le graphique. ──
  let graine = 7;
  const hasard = () => {
    graine = (graine * 16807) % 2147483647;
    return (graine - 1) / 2147483646;
  };
  const debutDuJour = (joursAvant) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - joursAvant);
    return d.getTime();
  };
  const MODES = ["cash", "cash", "cash", "flooz", "flooz", "tmoney"];
  for (let jAvant = 34; jAvant >= 2; jAvant--) {
    const nb = 2 + Math.floor(hasard() * 3);
    for (let k = 0; k < nb; k++) {
      const creee = debutDuJour(jAvant) + (8 + hasard() * 9) * H;
      const cli = HABITUES[Math.floor(hasard() * HABITUES.length)];
      const lignes = hasard() < 0.7 ? [ligne(hasard() < 0.5 ? 1 : 2, 2 + Math.round(hasard() * 10) / 2)] : [ligne(4, 2 + Math.floor(hasard() * 5)), ligne(3, 1 + Math.round(hasard() * 4) / 2)];
      commande({
        nom: cli.nom,
        lignes,
        nbPieces: 4 + Math.floor(hasard() * 12),
        il: (now - creee) / H,
        paiement: { type: "maintenant", mode: MODES[Math.floor(hasard() * MODES.length)] },
        employe: k % 2 === 0 ? SARA : KOSSI,
        etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }, { etape: "pret", extra: { emplacement: "Étagère A" } }, { etape: "remis" }],
        extra: { remisLe: creee + 7.5 * H, remisPar: k % 2 === 0 ? "Sara" : "Kossi" },
      });
    }
  }

  // Avis laissés dans l'appli client sur quelques commandes rendues (note en nombre + commentaire).
  const AVIS = [
    [5, "Très propre et bien plié, merci !"],
    [4, ""],
    [5, "Service rapide, je recommande."],
    [2, "Le col de ma chemise était encore taché."],
    [5, ""],
    [3, "Un peu de retard mais linge impeccable."],
    [4, "Bon accueil."],
  ];
  Object.values(commandes)
    .filter((c, i) => i % 11 === 3)
    .forEach((c, i) => {
      const [note, commentaire] = AVIS[i % AVIS.length];
      commandes[c.id] = { ...c, note, commentaire };
    });

  // Ancien client : deux commandes il y a 6 et 7 semaines.
  [52, 44].forEach((jAvant) => {
    commande({
      nom: "Kodjo Amegah",
      lignes: [ligne(2, 4)],
      nbPieces: 8,
      il: (now - (debutDuJour(jAvant) + 10 * H)) / H,
      paiement: { type: "maintenant", mode: "cash" },
      etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }, { etape: "pret", extra: { emplacement: "Étagère A" } }, { etape: "remis" }],
      extra: { remisLe: debutDuJour(jAvant) + 17 * H, remisPar: "Sara" },
    });
  });

  // Remise hier (payée hier).
  commande({
    nom: "Komi Agbeko",
    lignes: [ligne(2, 3.5)],
    nbPieces: 9,
    il: 30,
    paiement: { type: "maintenant", mode: "cash" },
    etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }, { etape: "pret", extra: { emplacement: "Étagère A" } }, { etape: "remis", extra: { remisLe: now - 26 * H, remisPar: "Sara" } }],
  });
  // Prête depuis 4 jours : à relancer.
  commande({
    nom: "Yawa Dossou",
    lignes: [ligne(6, 2, ["tache"], "Tache de sauce sur le boubou bleu"), ligne(4, 3)],
    nbPieces: 5,
    il: 24 * 5,
    delai: "demain",
    etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }, { etape: "pret", extra: { emplacement: "Casier 3" } }],
  });
  // Prête aujourd'hui, acompte versé.
  commande({
    nom: "Akossiwa Mensah",
    lignes: [ligne(2, 4.2), ligne(5, 1, ["delicat"])],
    nbPieces: 14,
    il: 26,
    delai: "demain",
    paiement: { type: "acompte", mode: "flooz", montant: 3000 },
    etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage", par: KOSSI }, { etape: "pret", par: KOSSI, extra: { emplacement: "Étagère B" } }],
  });
  // Au repassage, à finir aujourd'hui.
  commande({
    nom: "Afi Lawson",
    lignes: [ligne(2, 2.8, ["bouton"], "Bouton manquant chemise blanche")],
    nbPieces: 7,
    il: 5,
    delai: "8h",
    paiement: { type: "maintenant", mode: "tmoney" },
    etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }],
  });
  // En retard (promise il y a 1 h), au séchage.
  commande({
    nom: "Edem Kpodar",
    lignes: [ligne(1, 5)],
    nbPieces: 18,
    il: 5,
    delai: "4h",
    etapes: [{ etape: "lavage" }, { etape: "sechage" }],
    extra: { heureRetrait: new Date(now - H).toISOString() },
  });
  // Au lavage.
  commande({
    nom: "Komi Agbeko",
    lignes: [ligne(7, 2), ligne(1, 3, ["deteint"], "Pagne qui déteint, laver à part")],
    nbPieces: 8,
    il: 2,
    delai: "demain",
    etapes: [{ etape: "lavage" }],
  });
  // Hôtel : ramassage par livreur, poids estimé, livraison à organiser.
  commande({
    nom: "Hôtel Le Palmier",
    lignes: [ligne(1, 12)],
    nbPieces: 40,
    il: 1,
    delai: "demain",
    livraison: "les-deux",
    adresse: "Baguida, route d'Aného",
  });
  // Rendu ce matin SANS paiement (le gérant doit le voir).
  commande({
    nom: "Edem Kpodar",
    lignes: [ligne(4, 5)],
    nbPieces: 5,
    il: 28,
    delai: "demain",
    employe: KOSSI,
    etapes: [{ etape: "lavage" }, { etape: "sechage" }, { etape: "repassage" }, { etape: "pret", extra: { emplacement: "Casier 1" } }],
    extra: {},
  });
  {
    const c = commandes["JK-" + String(n).padStart(3, "0")];
    commandes[c.id] = allerA(c, "remis", "Kossi", { remisLe: now - 2 * H, remisPar: "Kossi", remiseSansPaiement: "Le client paiera demain matin" }, now - 2 * H);
  }
  // Tout juste reçu.
  commande({
    nom: "Yawa Dossou",
    lignes: [ligne(4, 4), ligne(3, 1.5)],
    nbPieces: 6,
    il: 0.5,
    delai: "8h",
    paiement: { type: "maintenant", mode: "cash" },
  });

  const jour = jourISO(maintenant);

  // ── Appli client : demandes en attente, un avis pas encore recopié, fiches de suivi ──
  const demandes = {};
  {
    const d = demandeRamassage(
      { nom: "Ama Koffi", tel: "+228 93 00 00 08", adresse: "https://maps.google.com/?q=6.2172,1.1891 (±15m)", panier: [{ tarifId: 1, poids: "5" }, { tarifId: 4, qte: 4 }], codeParrain: clientDe("Akossiwa Mensah").codeClient, source: "parrainage", numero: "RAM-4821" },
      TARIFS
    );
    demandes.dem_demo1 = { ...d, id: "dem_demo1", creeLe: now - 40 * 60000 };
    const pret = Object.values(commandes).find((c) => c.client === "Akossiwa Mensah" && c.statut === "Prêt");
    if (pret) {
      const l = demandeLivraison({ commandeId: pret.id, livraison: "recuperation", nom: "Akossiwa", tel: "+228 90 00 00 01", adresse: "Agoè Nyivé, près de l'église", numero: "LIV-2290" });
      demandes.dem_demo2 = { ...l, id: "dem_demo2", creeLe: now - 15 * 60000 };
    }
  }
  const avis = {};
  {
    const remise = Object.values(commandes).find((c) => c.client === "Komi Agbeko" && c.remisLe && c.remisLe > now - 30 * H);
    if (remise) avis[remise.id] = { id: remise.id, jeton: clientDe("Komi Agbeko").jeton, note: 4, commentaire: "Bien, mais j'ai attendu au comptoir.", creeLe: now - 3 * H };
    avisACopier(Object.values(commandes), Object.values(avis)).forEach((c) => {
      commandes[c.id] = c;
    });
  }
  const suivi = {};
  suivisAMettreAJour({ clients: Object.values(clients), commandes: Object.values(commandes), avis: Object.values(avis), paiement: { flooz: "+22879621085", tmoney: "+22893643596" }, maintenant }).forEach((sv) => {
    suivi[sv.jeton] = sv.contenu;
    clients[sv.fiche.id] = { ...clients[sv.fiche.id], suiviHash: sv.hash };
  });

  // ── Dépenses des jours passés ──
  const depenses = {
    dep_demo1: { id: "dep_demo1", libelle: "Savon de Marseille", montant: 1500, categorie: "Fournitures", date: dateCourte(maintenant), dateISO: jour, ts: now - 3 * H, employeNom: "Sara" },
  };
  for (let jAvant = 33; jAvant >= 1; jAvant--) {
    const ts = debutDuJour(jAvant) + 12 * H;
    const d = new Date(ts);
    let dep = null;
    if (jAvant === 10) dep = { libelle: "Facture d'électricité", montant: 8000, categorie: "Eau/Électricité" };
    else if (jAvant === 20) dep = { libelle: "Transport marché", montant: 2000, categorie: "Transport" };
    else if (jAvant % 3 === 0) dep = { libelle: "Lessive en poudre", montant: 1500, categorie: "Fournitures" };
    if (dep) depenses["dep_h" + jAvant] = { id: "dep_h" + jAvant, ...dep, date: dateCourte(d), dateISO: jourISO(d), ts, employeNom: jAvant % 2 ? "Sara" : "Kossi" };
  }

  // ── Clôtures des jours passés (hier : il manque 500 F ; il y a 3 jours : oubliée) ──
  const listeCmd = Object.values(commandes);
  const clotures = {};
  for (let jAvant = 34; jAvant >= 1; jAvant--) {
    if (jAvant === 3) continue;
    const j = jourISO(new Date(debutDuJour(jAvant)));
    const enc = encaissementsDuJour(listeCmd, j);
    if (enc.length === 0) continue;
    const totaux = totauxParMode(enc);
    const totalDeps = depensesDuJour(Object.values(depenses), j).reduce((t, d) => t + d.montant, 0);
    const ecart = jAvant === 1 ? -500 : 0;
    const r = calculerCloture({ totaux, totalDepenses: totalDeps, especesComptees: totaux.cash - totalDeps + ecart });
    const qui = jAvant % 2 ? SARA : KOSSI;
    const createdAt = Math.min(debutDuJour(jAvant) + 19.7 * H, now - H);
    clotures["clo_" + j] = {
      id: "clo_" + j,
      dateISO: j,
      date: dateCourte(dateDeJourISO(j)),
      encaisse: totaux.total,
      montantCompte: r.montantCompte,
      note: jAvant === 1 ? "Il manque 500 F, je ne sais pas où." : "",
      createdAt,
      especes: totaux.cash,
      flooz: totaux.flooz,
      tmoney: totaux.tmoney,
      depenses: totalDeps,
      especesAttendues: r.especesAttendues,
      especesComptees: r.especesComptees,
      ecart: r.ecart,
      nbPaiements: enc.length,
      employeId: qui.id,
      employeNom: qui.nom,
    };
  }

  // ── Journal d'hier et d'aujourd'hui, d'après les commandes ──
  const journal = {};
  const hier = jourISO(new Date(debutDuJour(1)));
  const recent = (ts) => ts && (jourISO(ts) === jour || jourISO(ts) === hier) && ts <= now;
  const emp = (nom) => (nom === "Kossi" ? KOSSI : SARA);
  let nj = 0;
  const noter = (ts, nom, type, detail) => {
    nj += 1;
    const id = "j_demo_" + nj;
    journal[id] = { id, employeId: emp(nom).id, employeNom: emp(nom).nom, type, detail, date: dateCourte(new Date(ts)), heure: new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), ts };
  };
  listeCmd.forEach((c) => {
    if (recent(c.createdAt)) noter(c.createdAt, c.employeNom, "commande", `${c.client} · ${c.id} · ${c.total.toLocaleString("fr-FR")} F`);
    (c.paiements || []).forEach((p) => recent(p.ts) && noter(p.ts, p.par, "paiement", `${c.client} · ${c.id} · ${p.montant.toLocaleString("fr-FR")} F · ${labelMode(p.mode)}`));
    (c.etapes || []).forEach((e) => {
      if (e.etape === "recu" || !recent(e.ts)) return;
      const sans = e.etape === "remis" && c.remiseSansPaiement ? " SANS PAIEMENT : " + c.remiseSansPaiement : "";
      noter(e.ts, e.par, "statut", `${c.client} · ${c.id} → ${infoEtape(e.etape).label}${sans}`);
    });
  });
  Object.values(clotures).forEach((k) => {
    if (recent(k.createdAt)) noter(k.createdAt, k.employeNom, "cloture", `Caisse clôturée · espèces ${k.especesComptees.toLocaleString("fr-FR")} F · écart ${k.ecart.toLocaleString("fr-FR")} F`);
  });

  return {
    config: {
      tarifs: { value: TARIFS },
      rewards: { value: REWARDS },
      pin: { value: "1234" },
      adminPw: { value: "admin123" },
      paiements: { value: { flooz: "+22879621085", tmoney: "+22893643596" } },
      statut: { value: { ouvert: true, message: "" } },
      objectif: { value: 50000 }, // l'ancien écran Caisse lit et enregistre un nombre
      compteurTickets: { n },
    },
    roles: ROLES_DEMO,
    employes: {
      emp_sara: { id: "emp_sara", nom: "Sara", pin: "1234", role: "Employé", emoji: "👩🏾" },
      emp_kossi: { id: "emp_kossi", nom: "Kossi", pin: "0000", role: "Employé", emoji: "👨🏾" },
    },
    livreurs: {
      L1: { id: "L1", nom: "Yao (moto)", tel: "+228 90 00 00 10", actif: true, courses: 3 },
      L2: { id: "L2", nom: "Mawuli", tel: "+228 90 00 00 11", actif: true, courses: 1 },
    },
    clients,
    commandes,
    depenses,
    promos: {
      promo_fin: { id: "promo_fin", label: "Fin d'année", remise: 10, cible: "tous", dateDebut: jourISO(new Date(debutDuJour(5))), dateFin: jourISO(new Date(debutDuJour(-25))), actif: true, createdAt: dateCourte(new Date(debutDuJour(5))) },
      promo_rentree: { id: "promo_rentree", label: "Rentrée", remise: 15, cible: "tous", dateDebut: jourISO(new Date(debutDuJour(95))), dateFin: jourISO(new Date(debutDuJour(80))), actif: true, createdAt: dateCourte(new Date(debutDuJour(95))) },
    },
    friperie: {
      fr_demo1: { id: "fr_demo1", nom: "Chemise en lin", taille: "L", etat: "Très bon état", prix: 3500, emoji: "👔" },
      fr_demo2: { id: "fr_demo2", nom: "Robe en wax", taille: "M", etat: "Comme neuve", prix: 6000, emoji: "👗" },
    },
    suivi,
    demandes,
    avis,
    clotures,
    cloturesMensuelles: {},
    ventesFriperie: {},
    journal,
    produits: {
      prod_lessive: { id: "prod_lessive", nom: "Lessive en poudre", categorie: "Lessive", unite: "kg", stock: 1.5, seuil: 2, emoji: "🧴", prix: 1200 },
      prod_javel: { id: "prod_javel", nom: "Eau de javel", categorie: "Produit taches", unite: "L", stock: 8, seuil: 3, emoji: "💧", prix: 500 },
      prod_sacs: { id: "prod_sacs", nom: "Sacs plastique", categorie: "Sacs", unite: "pièce(s)", stock: 25, seuil: 20, emoji: "🛍️", prix: 25 },
    },
    stockMvts: Object.fromEntries(
      [
        ["prod_lessive", "Lessive en poudre", "kg", "entree", 5, 0.5, 12, "Achat au marché", "Sara"],
        ["prod_javel", "Eau de javel", "L", "entree", 10, 0, 15, "Livraison fournisseur", "Kossi"],
        ["prod_lessive", "Lessive en poudre", "kg", "sortie", 2, 5.5, 6, "Utilisé à l'atelier", "Kossi"],
        ["prod_javel", "Eau de javel", "L", "sortie", 2, 10, 3, "Utilisé à l'atelier", "Sara"],
        ["prod_lessive", "Lessive en poudre", "kg", "sortie", 2, 3.5, 1, "Utilisé à l'atelier", "Sara"],
        ["prod_sacs", "Sacs plastique", "pièce(s)", "sortie", 15, 40, 2, "Donnés aux clients", "Kossi"],
      ].map(([produitId, produitNom, unite, type, qte, avant, jAvant, note, qui], i) => {
        const ts = debutDuJour(jAvant) + 11 * H;
        const id = "mvt_demo_" + i;
        return [id, { id, produitId, produitNom, type, qte, unite, stockAvant: avant, stockApres: type === "entree" ? avant + qte : avant - qte, note, employeNom: qui, date: dateCourte(new Date(ts)), heure: new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), ts }];
      })
    ),
  };
}
