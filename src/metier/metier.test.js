import { etapeDe, allerA, etapeSuivante, STATUT_DE_ETAPE } from "./etapes";
import { calculerTotal, montantLigne, recalculer, trouverClient, remiseAuto, niveau } from "./calculs";
import { ajouterPaiement, resteAPayer, estPaye, encaissementsDuJour, totauxParMode, depensesDuJour, calculerCloture, majEtatPaiement } from "./paiements";
import { construireCommande, clientApresDepot, tachesAFaire, appliquerCadeau, heurePromise } from "./commandes";
import { telInternational, jourISO, dateCourte } from "./format";

const KG = (poids, prix = 1000) => ({ tarifId: 1, label: "Lavage", prix, type: "kg", poids, qte: 1 });
const PC = (qte, prix = 400) => ({ tarifId: 2, label: "Chemise", prix, type: "unite", poids: 0, qte });

describe("étapes du linge", () => {
  test("une ancienne commande est lue d'après son statut", () => {
    expect(etapeDe({ statut: "En cours" })).toBe("recu");
    expect(etapeDe({ statut: "Prêt" })).toBe("pret");
    expect(etapeDe({ statut: "Récupéré" })).toBe("remis");
  });
  test("l'étape détaillée est gardée si elle correspond au statut", () => {
    expect(etapeDe({ statut: "En cours", etape: "repassage" })).toBe("repassage");
  });
  test("si le gérant a changé le statut dans l'ancien écran, le statut l'emporte", () => {
    expect(etapeDe({ statut: "Prêt", etape: "lavage" })).toBe("pret");
    expect(etapeDe({ statut: "Récupéré", etape: "pret" })).toBe("remis");
  });
  test("avancer met à jour le statut lu par l'appli client et garde l'historique", () => {
    let c = { id: "JK-1", statut: "En cours", etape: "recu", etapes: [] };
    for (const e of ["lavage", "sechage", "repassage"]) {
      c = allerA(c, e, "Sara", {}, 1);
      expect(c.statut).toBe("En cours");
    }
    c = allerA(c, "pret", "Sara", { emplacement: "B" }, 2);
    expect(c.statut).toBe("Prêt");
    expect(c.emplacement).toBe("B");
    c = allerA(c, "remis", "Kossi", {}, 3);
    expect(c.statut).toBe("Récupéré");
    expect(c.etapes.map((e) => e.etape)).toEqual(["lavage", "sechage", "repassage", "pret", "remis"]);
    expect(c.etapes[4].par).toBe("Kossi");
  });
  test("ordre des étapes", () => {
    expect(etapeSuivante("recu")).toBe("lavage");
    expect(etapeSuivante("pret")).toBe("remis");
    expect(etapeSuivante("remis")).toBe(null);
    expect(Object.keys(STATUT_DE_ETAPE)).toHaveLength(6);
  });
});

describe("calculs de prix", () => {
  test("montant au kilo et à la pièce", () => {
    expect(montantLigne(KG(2.5))).toBe(2500);
    expect(montantLigne(PC(3))).toBe(1200);
  });
  test("remise puis parrainage (10 % après remise) et livraison", () => {
    const r = calculerTotal({ lignes: [KG(4), PC(5)], frais: 500, remisePct: 10, parrainage: true });
    // 4000 + 2000 + 500 = 6500 ; remise 650 ; parrainage 10 % de 5850 = 585
    expect(r.sousTotal).toBe(6000);
    expect(r.remiseMontant).toBe(650);
    expect(r.remiseParrainage).toBe(585);
    expect(r.total).toBe(5265);
    expect(r.points).toBe(52);
  });
  test("remise automatique = meilleure entre promo du jour et niveau fidélité", () => {
    const promos = [{ actif: true, remise: 5, dateDebut: "2026-12-01", dateFin: "2026-12-31" }];
    expect(remiseAuto({ points: 350 }, promos, "2026-12-04")).toBe(10);
    expect(remiseAuto({ points: 10 }, promos, "2026-12-04")).toBe(5);
    expect(remiseAuto(null, promos, "2027-01-02")).toBe(0);
    expect(niveau(600).label).toBe("Platinum");
  });
  test("correction du poids réel recalcule le total en gardant le parrainage", () => {
    const c = { panier: [KG(5)], livraison: null, remise: 0, total: 4500, poids: 5 }; // 500 F de parrainage déjà accordés
    const r = recalculer(c, { nouveauPoids: 6 });
    expect(r.poids).toBe(6);
    expect(r.total).toBe(5500);
  });
  test("client retrouvé par téléphone même écrit autrement", () => {
    const clients = [{ id: "a", nom: "Ama", tel: "+228 90 12 34 56" }];
    expect(trouverClient(clients, { nom: "", tel: "90123456" }).id).toBe("a");
    expect(trouverClient(clients, { nom: "ama", tel: "" }).id).toBe("a");
    expect(trouverClient(clients, { nom: "Kofi", tel: "91000000" })).toBe(null);
  });
});

describe("paiements et caisse", () => {
  const base = { id: "JK-9", client: "Ama", total: 5000, paiementConfirme: false };
  test("acompte puis solde", () => {
    let c = ajouterPaiement(base, { montant: 2000, mode: "flooz", par: "Sara", ts: 10 });
    expect(resteAPayer(c)).toBe(3000);
    expect(c.paiementConfirme).toBe(false);
    c = ajouterPaiement(c, { montant: 3000, mode: "cash", par: "Sara", ts: 20 });
    expect(resteAPayer(c)).toBe(0);
    expect(c.paiementConfirme).toBe(true);
    expect(c.paiement).toBe("cash");
    expect(c.payeLe).toBe(20);
  });
  test("une ancienne commande marquée payée n'a plus rien à payer", () => {
    expect(resteAPayer({ total: 3000, paiementConfirme: true })).toBe(0);
    expect(estPaye({ total: 3000, paiementConfirme: false })).toBe(false);
  });
  test("si le total augmente après pesée, le paiement redevient incomplet", () => {
    let c = ajouterPaiement(base, { montant: 5000, mode: "cash", ts: 1 });
    c = majEtatPaiement({ ...c, total: 6000 });
    expect(c.paiementConfirme).toBe(false);
    expect(resteAPayer(c)).toBe(1000);
  });
  test("la caisse du jour compte les paiements reçus ce jour-là, pas la date de dépôt", () => {
    const aujourdHui = new Date(2026, 11, 4, 10).getTime();
    const hier = new Date(2026, 11, 3, 10).getTime();
    const deposeHierPayeAujourdhui = ajouterPaiement({ ...base, id: "A", date: dateCourte(new Date(hier)) }, { montant: 5000, mode: "cash", ts: aujourdHui });
    const acompteHier = ajouterPaiement({ ...base, id: "B" }, { montant: 1000, mode: "flooz", ts: hier });
    const ancienneDuJour = { id: "C", total: 2000, paiementConfirme: true, paiement: "tmoney", date: dateCourte(new Date(aujourdHui)) };
    const ancienneHier = { id: "D", total: 9000, paiementConfirme: true, paiement: "cash", date: dateCourte(new Date(hier)) };
    const enc = encaissementsDuJour([deposeHierPayeAujourdhui, acompteHier, ancienneDuJour, ancienneHier], "2026-12-04");
    expect(enc.map((e) => e.cmdId).sort()).toEqual(["A", "C"]);
    const t = totauxParMode(enc);
    expect(t).toEqual({ cash: 5000, flooz: 0, tmoney: 2000, total: 7000 });
  });
  test("dépenses du jour, anciennes (date courte) et nouvelles (date ISO)", () => {
    const deps = [
      { montant: 500, dateISO: "2026-12-04" },
      { montant: 300, date: dateCourte(new Date(2026, 11, 4)) },
      { montant: 900, dateISO: "2026-12-03" },
    ];
    expect(depensesDuJour(deps, "2026-12-04").reduce((s, d) => s + d.montant, 0)).toBe(800);
  });
  test("écart de clôture, et même écart dans l'ancien écran (montantCompte − encaisse)", () => {
    const totaux = { cash: 10000, flooz: 3000, tmoney: 2000, total: 15000 };
    const r = calculerCloture({ totaux, totalDepenses: 1500, especesComptees: 8000 });
    expect(r.especesAttendues).toBe(8500);
    expect(r.ecart).toBe(-500);
    expect(r.montantCompte - totaux.total).toBe(r.ecart);
  });
});

describe("dépôt", () => {
  const maintenant = new Date(2026, 11, 4, 9, 0);
  const args = {
    id: "JK-100",
    client: { nom: "Ama ", tel: "90123456", codeClient: "CLI-AMA3456" },
    lignes: [{ ...KG(3), remarques: ["tache"], note: "col" }, PC(2)],
    nbPieces: 9,
    pochesVerifiees: true,
    note: "",
    delai: "4h",
    livraison: null,
    remisePct: 0,
    parrainage: false,
    employe: { id: "e1", nom: "Sara" },
    maintenant,
  };
  test("la commande créée reste lisible par l'ancien écran et l'appli client", () => {
    const c = construireCommande({ ...args, paiement: { type: "retrait", mode: "cash" } });
    expect(c.client).toBe("Ama");
    expect(c.statut).toBe("En cours");
    expect(c.etape).toBe("recu");
    expect(c.total).toBe(3800);
    expect(c.poids).toBe(3);
    expect(c.paiementConfirme).toBe(false);
    expect(c.panier[0].remarques).toEqual(["tache"]);
    expect(c.date).toBe(dateCourte(maintenant));
    expect(new Date(c.heureRetrait).getHours()).toBe(13);
  });
  test("payé tout de suite ou acompte", () => {
    expect(construireCommande({ ...args, paiement: { type: "maintenant", mode: "flooz" } }).paiementConfirme).toBe(true);
    const a = construireCommande({ ...args, paiement: { type: "acompte", mode: "cash", montant: 1000 } });
    expect(resteAPayer(a)).toBe(2800);
  });
  test("linge ramassé par un livreur : poids à confirmer", () => {
    const c = construireCommande({ ...args, livraison: "depot", fraisLiv: 500, paiement: { type: "retrait" } });
    expect(c.poidsStatut).toBe("estimated");
    expect(c.livraisonStatut).toBe("pending");
    expect(c.total).toBe(4300);
  });
  test("un client existant gagne ses points dès le dépôt", () => {
    const c = construireCommande({ ...args, paiement: { type: "retrait" } });
    const cli = clientApresDepot({ id: "x", nom: "Ama", points: 10, commandes: [], historique: [], totalDepense: 1000 }, c, { nom: "Ama", tel: "" });
    expect(cli.points).toBe(10 + c.points);
    expect(cli.commandes[0].id).toBe("JK-100");
    expect(cli.totalDepense).toBe(1000 + c.total);
  });
  // 4 déc. 2026 = vendredi, 5 = samedi (8 h – 13 h), 6 = dimanche (fermé), 7 = lundi (9 h – 19 h).
  test("demain matin = à l'ouverture du lendemain", () => {
    const d = heurePromise("demain", maintenant); // vendredi → samedi 8 h
    expect([d.getDate(), d.getHours()]).toEqual([5, 8]);
    const lundi = heurePromise("demain", new Date(2026, 11, 7, 10, 0)); // lundi → mardi 9 h
    expect([lundi.getDate(), lundi.getHours()]).toEqual([8, 9]);
  });
  test("une heure promise boutique fermée passe à la prochaine ouverture", () => {
    const soir = new Date(2026, 11, 4, 18, 30);
    const d = heurePromise("4h", soir); // vendredi 22 h 30 → samedi 8 h
    expect([d.getDate(), d.getHours()]).toEqual([5, 8]);
    const tot = heurePromise("1h", new Date(2026, 11, 4, 5, 0)); // 6 h → 9 h le même jour
    expect([tot.getDate(), tot.getHours()]).toEqual([4, 9]);
    const ok = heurePromise("2h", new Date(2026, 11, 4, 10, 0));
    expect(ok.getHours()).toBe(12);
    const fermeture = heurePromise("2h", new Date(2026, 11, 4, 17, 0)); // 19 h pile : encore ouvert
    expect([fermeture.getDate(), fermeture.getHours()]).toEqual([4, 19]);
  });
  test("le dimanche est fermé : on passe au lundi", () => {
    const samedi = heurePromise("4h", new Date(2026, 11, 5, 11, 0)); // samedi 15 h → lundi 9 h
    expect([samedi.getDate(), samedi.getHours()]).toEqual([7, 9]);
    const demain = heurePromise("demain", new Date(2026, 11, 5, 10, 0)); // samedi → lundi 9 h
    expect([demain.getDate(), demain.getHours()]).toEqual([7, 9]);
    const deuxJours = heurePromise("2j", maintenant); // vendredi + 2 jours = dimanche → lundi 9 h
    expect([deuxJours.getDate(), deuxJours.getHours()]).toEqual([7, 9]);
  });
});

describe("cadeaux et tâches", () => {
  test("un cadeau de type remise réduit le total et retire les points", () => {
    const { clientMaj, cmdMaj } = appliquerCadeau({ points: 120 }, { total: 4000, note: "" }, { id: 1, label: "-50%", pts: 100, type: "remise", valeur: 50 }, "4 déc.");
    expect(clientMaj.points).toBe(20);
    expect(cmdMaj.total).toBe(2000);
    expect(cmdMaj.recompenseAppliquee).toBe("-50%");
  });
  test("liste « à faire » : retard, livraison, relance", () => {
    const now = new Date(2026, 11, 4, 12);
    const H = 3600000;
    const cmds = [
      { id: "1", statut: "En cours", etape: "lavage", heureRetrait: new Date(now - H).toISOString() },
      { id: "2", statut: "En cours", livraison: "depot", livraisonStatut: "pending" },
      { id: "3", statut: "Prêt", etape: "pret", etapes: [{ etape: "pret", ts: now - 4 * 24 * H }] },
      { id: "4", statut: "Prêt", etape: "pret", etapes: [{ etape: "pret", ts: now - 4 * 24 * H }], relanceLe: now - H },
      { id: "5", statut: "Récupéré", livraison: "depot", livraisonStatut: "pending" },
    ];
    const t = tachesAFaire(cmds, now);
    expect(t.map((x) => x.type)).toEqual(["retard", "livraison", "relance"]);
    expect(t[2].c.id).toBe("3");
  });
});

test("numéro WhatsApp : ajoute l'indicatif du Togo", () => {
  expect(telInternational("90 12 34 56")).toBe("22890123456");
  expect(telInternational("+228 90 12 34 56")).toBe("22890123456");
  expect(telInternational("0022890123456")).toBe("22890123456");
  expect(jourISO(new Date(2026, 0, 5))).toBe("2026-01-05");
});
