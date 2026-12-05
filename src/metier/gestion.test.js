import {
  tousLesEncaissements,
  argentParJour,
  resumeMois,
  comparaisonMois,
  meilleursClients,
  jourDeDateCourte,
  joursDuMois,
  moisPrecedent,
  derniersJours,
  objectifEnNombre,
  activiteDuJour,
  compteParEtape,
  alertesGerant,
  commandeModifiee,
  paiementRetire,
  clientApresSuppression,
  clotureCorrigee,
  stockBas,
  GERANT,
} from "./gestion";
import { encaissementsDuJour, ajouterPaiement, resteAPayer } from "./paiements";
import { construireCommande, tachesAFaire } from "./commandes";
import { jourISO, dateCourte } from "./format";

const KG = (poids, prix = 1000) => ({ tarifId: 1, label: "Lavage", prix, type: "kg", poids, qte: 1 });
const PC = (qte, prix = 400) => ({ tarifId: 2, label: "Chemise", prix, type: "unite", poids: 0, qte });
const T = (a, m, j, h = 10) => new Date(a, m - 1, j, h, 0, 0).getTime();

function cmd(id, total, paiements, extra = {}) {
  return { id, client: "Client " + id, codeClient: "CLI-" + id, total, statut: "Récupéré", paiements, paiementConfirme: true, ...extra };
}

describe("dates du gérant", () => {
  test("jours d'un mois et mois précédent", () => {
    expect(joursDuMois("2026-02")).toHaveLength(28);
    expect(joursDuMois("2026-12", 5)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(moisPrecedent("2026-01")).toBe("2025-12");
    expect(derniersJours(3, "2026-03-01")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
  });
  test("les anciennes dates courtes sont retrouvées", () => {
    const maintenant = new Date(2026, 11, 5);
    expect(jourDeDateCourte(dateCourte(new Date(2026, 11, 4)), maintenant)).toBe("2026-12-04");
    expect(jourDeDateCourte(dateCourte(new Date(2026, 6, 14)), maintenant)).toBe("2026-07-14");
    // Une date de fin d'année vue en janvier est celle de l'année d'avant.
    expect(jourDeDateCourte(dateCourte(new Date(2026, 11, 28)), new Date(2027, 0, 3))).toBe("2026-12-28");
    expect(jourDeDateCourte("n'importe quoi", maintenant)).toBe(null);
  });
  test("l'objectif est toujours un nombre (corrige « Objectif : NaN »)", () => {
    expect(objectifEnNombre(30000)).toBe(30000);
    expect(objectifEnNombre({ montant: 50000 })).toBe(50000);
    expect(objectifEnNombre(undefined)).toBe(50000);
    expect(objectifEnNombre("abc")).toBe(50000);
  });
});

describe("argent du gérant (par date de paiement)", () => {
  const commandes = [
    // Acompte le 3, solde le 5.
    cmd("A", 5000, [
      { montant: 2000, mode: "flooz", ts: T(2026, 12, 3) },
      { montant: 3000, mode: "cash", ts: T(2026, 12, 5) },
    ]),
    // Ancienne commande sans liste de paiements, payée le jour de sa création.
    { id: "B", client: "Ancien", total: 1500, paiementConfirme: true, paiement: "tmoney", createdAt: T(2026, 12, 5, 9), date: dateCourte(new Date(2026, 11, 5)) },
    // Paiement du mois dernier.
    cmd("C", 4000, [{ montant: 4000, mode: "cash", ts: T(2026, 11, 4) }]),
    // Pas payée.
    { id: "D", client: "D", total: 900, paiements: [], paiementConfirme: false },
  ];
  const depenses = [
    { id: "d1", montant: 500, dateISO: "2026-12-05" },
    { id: "d2", montant: 300, date: dateCourte(new Date(2026, 11, 3)) }, // ancienne dépense sans dateISO
  ];
  const maintenant = new Date(2026, 11, 5, 18);

  test("même résultat que la caisse employé pour un jour", () => {
    const jour = "2026-12-05";
    const tous = tousLesEncaissements(commandes, maintenant).filter((e) => e.jour === jour);
    const caisse = encaissementsDuJour(commandes, jour);
    expect(tous.reduce((s, e) => s + e.montant, 0)).toBe(caisse.reduce((s, e) => s + e.montant, 0));
    expect(tous.reduce((s, e) => s + e.montant, 0)).toBe(4500);
  });
  test("argent jour par jour, par mode, avec les dépenses", () => {
    const [j3, j4, j5] = argentParJour(commandes, depenses, ["2026-12-03", "2026-12-04", "2026-12-05"], maintenant);
    expect(j3).toMatchObject({ encaisse: 2000, flooz: 2000, depenses: 300 });
    expect(j4.encaisse).toBe(0);
    expect(j5).toMatchObject({ encaisse: 4500, cash: 3000, tmoney: 1500, depenses: 500 });
  });
  test("résumé du mois et comparaison avec le mois dernier à date égale", () => {
    const r = resumeMois(commandes, depenses, "2026-12", 5, maintenant);
    expect(r).toMatchObject({ encaisse: 6500, depenses: 800, reste: 5700 });
    const comp = comparaisonMois(commandes, depenses, maintenant);
    expect(comp.actuel.encaisse).toBe(6500);
    expect(comp.avant.encaisse).toBe(4000); // le 4 novembre est avant le 5
    expect(comp.evolution).toBe(63);
  });
  test("meilleurs clients d'après ce qu'ils ont payé", () => {
    const top = meilleursClients(commandes, "2026-12-01", "2026-12-31", 5, maintenant);
    expect(top[0]).toMatchObject({ client: "Client A", total: 5000, nb: 1 });
    expect(top.map((t) => t.client)).toEqual(["Client A", "Ancien"]);
  });
});

describe("employés et commandes", () => {
  const jour = "2026-12-05";
  const journal = [
    { employeId: "emp_sara", employeNom: "Sara", type: "commande", detail: "x", ts: T(2026, 12, 5, 8) },
    { employeId: "emp_sara", employeNom: "Sara", type: "paiement", detail: "x", ts: T(2026, 12, 5, 9) },
    { employeId: "emp_sara", employeNom: "Sara", type: "statut", detail: "Komi · JK-1 → Remis", ts: T(2026, 12, 5, 17) },
    { employeId: "emp_kossi", employeNom: "Kossi", type: "statut", detail: "Afi · JK-2 → Lavage", ts: T(2026, 12, 5, 11) },
    { employeId: "emp_kossi", employeNom: "Kossi", type: "commande", detail: "hier", ts: T(2026, 12, 4, 11) },
    { employeId: GERANT.id, employeNom: "Gérant", type: "commande", detail: "moi", ts: T(2026, 12, 5, 12) },
  ];
  test("activité du jour par employé, sans le gérant", () => {
    const a = activiteDuJour(journal, jour);
    expect(a.map((x) => x.nom)).toEqual(["Sara", "Kossi"]);
    expect(a[0]).toMatchObject({ nb: 3, depots: 1, encaissements: 1, remises: 1, premiere: T(2026, 12, 5, 8), derniere: T(2026, 12, 5, 17) });
    expect(a[1]).toMatchObject({ nb: 1, depots: 0 });
  });
  test("commandes par étape (les remises ne comptent pas)", () => {
    const t = compteParEtape([{ statut: "En cours", etape: "lavage" }, { statut: "En cours" }, { statut: "Prêt" }, { statut: "Récupéré" }]);
    expect(t).toEqual({ recu: 1, lavage: 1, sechage: 0, repassage: 0, pret: 1 });
  });
  test("stock bas", () => {
    expect(stockBas([{ nom: "Savon", stock: 1, seuil: 2 }, { nom: "Javel", stock: 5, seuil: 2 }, { nom: "Sacs", stock: 0, seuil: 0 }]).map((p) => p.nom)).toEqual(["Savon"]);
  });
});

describe("alertes du gérant", () => {
  const maintenant = new Date(2026, 11, 5, 21);
  const aujourdhui = jourISO(maintenant);
  const hier = "2026-12-04";
  const commandes = [
    cmd("P1", 3000, [{ montant: 3000, mode: "cash", ts: T(2026, 12, 5, 10) }]),
    cmd("P2", 2000, [{ montant: 2000, mode: "cash", ts: T(2026, 12, 4, 10) }]),
    cmd("P3", 1000, [{ montant: 1000, mode: "cash", ts: T(2026, 12, 4, 21) }]), // après la clôture d'hier
    { id: "R1", client: "Yawa", total: 2500, paiements: [], paiementConfirme: false, statut: "Récupéré", etape: "remis", remisLe: T(2026, 12, 5, 15), remisPar: "Kossi", remiseSansPaiement: "Reviendra payer demain" },
  ];
  const clotures = [{ id: "clo_" + hier, dateISO: hier, ecart: -500, note: "Monnaie", employeNom: "Sara", createdAt: T(2026, 12, 4, 20) }];
  const journal = [{ id: "j1", type: "suppression", employeId: "emp_kossi", employeNom: "Kossi", detail: "JK-9", ts: T(2026, 12, 5, 12) }];
  const produits = [{ nom: "Lessive", stock: 1, seuil: 3 }];

  test("toutes les situations à regarder, les plus graves d'abord", () => {
    const a = alertesGerant({ commandes, journal, clotures, produits, taches: tachesAFaire(commandes, maintenant) }, maintenant);
    const cles = a.map((x) => x.cle);
    expect(cles).toContain("clo-jour"); // 21 h et pas de clôture
    expect(cles).not.toContain("clo-hier"); // hier est clôturé
    expect(cles).toContain("ecart-" + hier);
    expect(cles).toContain("apres-" + hier);
    expect(cles).toContain("sanspaie-R1");
    expect(cles).toContain("suppr-j1");
    expect(cles).toContain("stock");
    expect(a[0].niveau).toBe("rouge");
    expect(a[a.length - 1].niveau).toBe("orange");
    expect(aujourdhui).toBe("2026-12-05");
  });
  test("le gérant n'est pas alerté de ses propres suppressions", () => {
    const a = alertesGerant({ commandes: [], journal: [{ ...journal[0], employeId: GERANT.id }], clotures: [], produits: [] }, maintenant);
    expect(a).toEqual([]);
  });
});

describe("corrections du gérant", () => {
  const base = () =>
    construireCommande({
      id: "JK-50",
      client: { nom: "Akossiwa", tel: "90000001", codeClient: "CLI-AKO0001" },
      lignes: [KG(4), PC(2)],
      nbPieces: 10,
      delai: "4h",
      paiement: { type: "acompte", mode: "cash", montant: 2000 },
      employe: { id: "emp_sara", nom: "Sara" },
      maintenant: new Date(2026, 11, 5, 9),
    });

  test("modifier une commande avec acompte : nouveau total, acompte gardé, reste à payer juste", () => {
    const c = base();
    expect(c.total).toBe(4800);
    const { commande, resume } = commandeModifiee(c, { client: "Akossiwa M.", tel: "90000001", note: "", lignes: [KG(5), PC(2)], livraison: null, frais: 0, remisePct: 10 }, "Gérant", 1);
    expect(commande.total).toBe(5220); // (5 kg × 1000 + 2 × 400) − 10 %
    expect(commande.paiements).toHaveLength(1);
    expect(resteAPayer(commande)).toBe(commande.total - 2000);
    expect(commande.modifs).toHaveLength(1);
    expect(resume).toMatch(/client/);
    expect(resume).toMatch(/total/);
  });
  test("une réduction de parrainage déjà accordée est gardée", () => {
    const c = construireCommande({ id: "JK-51", client: { nom: "Edem", tel: "1", codeClient: "X" }, lignes: [KG(10)], delai: "4h", parrainage: true, maintenant: new Date(2026, 11, 5) });
    expect(c.total).toBe(9000);
    const { commande } = commandeModifiee(c, { client: "Edem", tel: "1", note: "", lignes: [KG(10)], livraison: null, frais: 0, remisePct: 0 }, "Gérant");
    expect(commande.total).toBe(9000);
  });
  test("ajouter une livraison la met « à organiser »", () => {
    const c = base();
    const { commande } = commandeModifiee(c, { client: c.client, tel: c.tel, note: "", lignes: c.panier, livraison: "recuperation", adresse: "Baguida", frais: 500, remisePct: 0 }, "Gérant");
    expect(commande.livraisonStatut).toBe("pending");
    expect(commande.total).toBe(5300);
  });
  test("retirer un paiement saisi par erreur le garde pour la trace", () => {
    let c = base();
    c = ajouterPaiement(c, { montant: 2800, mode: "flooz", par: "Sara", ts: 5 });
    expect(c.paiementConfirme).toBe(true);
    const r = paiementRetire(c, 1, "Flooz jamais reçu", "Gérant", 9);
    expect(r.paiements).toHaveLength(1);
    expect(r.paiementConfirme).toBe(false);
    expect(r.payeLe).toBeNull();
    expect(resteAPayer(r)).toBe(2800);
    expect(r.paiementsAnnules[0]).toMatchObject({ montant: 2800, raison: "Flooz jamais reçu", annulePar: "Gérant" });
  });
  test("supprimer une commande retire ses points et son montant de la fiche client", () => {
    const c = { id: "JK-7", total: 3000, points: 30 };
    const cli = { points: 100, totalDepense: 10000, commandes: [{ id: "JK-7" }, { id: "JK-6" }], historique: [{ id: "JK-7" }, { date: "x", pts: 20 }] };
    const r = clientApresSuppression(cli, c);
    expect(r).toMatchObject({ points: 70, totalDepense: 7000 });
    expect(r.commandes).toEqual([{ id: "JK-6" }]);
    expect(r.historique).toEqual([{ date: "x", pts: 20 }]);
  });
  test("corriger une clôture garde l'ancienne version", () => {
    const a = { id: "clo_x", especesComptees: 1000, ecart: -500 };
    const b = clotureCorrigee(a, { especesComptees: 1500, ecart: 0 }, "Gérant", 7);
    expect(b.ecart).toBe(0);
    expect(b.corrections[0]).toMatchObject({ especesComptees: 1000, ecart: -500, corrigePar: "Gérant", corrigeLe: 7 });
  });
});
