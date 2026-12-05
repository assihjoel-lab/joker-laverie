// Données d'exemple pour le mode démo (inventées). Les dates sont calculées
// par rapport au moment où la démo est ouverte pour la première fois.
import { construireCommande, clientApresDepot } from "../metier/commandes";
import { allerA } from "../metier/etapes";
import { ajouterPaiement } from "../metier/paiements";
import { dateCourte, jourISO } from "../metier/format";
import { codeClient } from "../metier/calculs";

const TARIFS = [
  { id: 1, label: "Lavage + séchage + pliage", prix: 800, type: "kg" },
  { id: 2, label: "Lavage + repassage", prix: 1000, type: "kg" },
  { id: 3, label: "Repassage seul", prix: 700, type: "kg" },
  { id: 4, label: "Chemise (lavée repassée)", prix: 400, type: "unite" },
  { id: 5, label: "Costume 2 pièces", prix: 2500, type: "unite" },
  { id: 6, label: "Robe / boubou", prix: 1000, type: "unite" },
  { id: 7, label: "Couette / drap", prix: 2000, type: "unite" },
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
];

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
    depenses: {
      dep_demo1: { id: "dep_demo1", libelle: "Savon de Marseille", montant: 1500, categorie: "Fournitures", date: dateCourte(maintenant), dateISO: jour, ts: now - 3 * H, employeNom: "Sara" },
    },
    promos: {},
    friperie: {},
    clotures: {},
    cloturesMensuelles: {},
    ventesFriperie: {},
    journal: {},
    produits: {},
    stockMvts: {},
  };
}
